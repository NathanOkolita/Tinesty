package observability

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/exporters/prometheus"
	"go.opentelemetry.io/otel/metric"
	sdkmetric "go.opentelemetry.io/otel/sdk/metric"
)

func Setup() (*sdkmetric.MeterProvider, error) {
	exporter, err := prometheus.New()
	if err != nil {
		return nil, err
	}
	durationView := sdkmetric.NewView(
		sdkmetric.Instrument{Name: "http.server.request.duration"},
		sdkmetric.Stream{Aggregation: sdkmetric.AggregationExplicitBucketHistogram{Boundaries: []float64{.005, .01, .025, .05, .1, .25, .5, 1, 2.5, 5}}},
	)
	sizeView := func(name string) sdkmetric.View {
		return sdkmetric.NewView(
			sdkmetric.Instrument{Name: name},
			sdkmetric.Stream{Aggregation: sdkmetric.AggregationExplicitBucketHistogram{Boundaries: []float64{0, 128, 512, 1024, 4096, 16384, 65536, 262144, 1048576}}},
		)
	}
	provider := sdkmetric.NewMeterProvider(sdkmetric.WithReader(exporter), sdkmetric.WithView(durationView, sizeView("http.server.request.body.size"), sizeView("http.server.response.body.size")))
	otel.SetMeterProvider(provider)
	return provider, nil
}

type instruments struct {
	requests      metric.Int64Counter
	errors        metric.Int64Counter
	requestBytes  metric.Int64Histogram
	responseBytes metric.Int64Histogram
	duration      metric.Float64Histogram
	active        metric.Int64UpDownCounter
	uniqueVisits  metric.Int64Counter
	dailyUnique   metric.Int64ObservableGauge
}

type middleware struct {
	db      *pgxpool.Pool
	secret  []byte
	metrics instruments
	seen    sync.Map
}

func Wrap(next http.Handler, db *pgxpool.Pool, identitySecret string) http.Handler {
	meter := otel.Meter("word-slide-api")
	m := &middleware{db: db, secret: []byte(identitySecret)}
	m.metrics.requests, _ = meter.Int64Counter("http.server.request.count")
	m.metrics.errors, _ = meter.Int64Counter("http.server.error.count")
	m.metrics.requestBytes, _ = meter.Int64Histogram("http.server.request.body.size", metric.WithUnit("By"))
	m.metrics.responseBytes, _ = meter.Int64Histogram("http.server.response.body.size", metric.WithUnit("By"))
	m.metrics.duration, _ = meter.Float64Histogram("http.server.request.duration", metric.WithUnit("s"))
	m.metrics.active, _ = meter.Int64UpDownCounter("http.server.active_requests")
	m.metrics.uniqueVisits, _ = meter.Int64Counter("word_slide.api.unique_visits")
	m.metrics.dailyUnique, _ = meter.Int64ObservableGauge("word_slide.api.daily_unique_visits")
	_, _ = meter.RegisterCallback(func(ctx context.Context, observer metric.Observer) error {
		day := time.Now().UTC().Format("2006-01-02")
		var count int64
		if err := db.QueryRow(ctx, `SELECT COUNT(*) FROM "ApiVisit" WHERE "day"=$1`, day).Scan(&count); err != nil {
			return err
		}
		observer.ObserveInt64(m.metrics.dailyUnique, count, metric.WithAttributes(attribute.String("visit.day", day)))
		return nil
	}, m.metrics.dailyUnique)
	return m.handle(next)
}

type responseRecorder struct {
	http.ResponseWriter
	status int
	bytes  int64
}

func (r *responseRecorder) WriteHeader(status int) {
	if r.status == 0 {
		r.status = status
		r.ResponseWriter.WriteHeader(status)
	}
}
func (r *responseRecorder) Write(data []byte) (int, error) {
	if r.status == 0 {
		r.WriteHeader(http.StatusOK)
	}
	n, err := r.ResponseWriter.Write(data)
	r.bytes += int64(n)
	return n, err
}

func (m *middleware) handle(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		started := time.Now()
		m.metrics.active.Add(r.Context(), 1)
		recorder := &responseRecorder{ResponseWriter: w}
		next.ServeHTTP(recorder, r)
		m.metrics.active.Add(r.Context(), -1)
		status := recorder.status
		if status == 0 {
			status = http.StatusOK
		}
		route := r.Pattern
		if route == "" {
			route = "unmatched"
		}
		attrs := metric.WithAttributes(attribute.String("http.request.method", r.Method), attribute.String("http.route", route), attribute.Int("http.response.status_code", status))
		m.metrics.requests.Add(r.Context(), 1, attrs)
		if status >= 400 {
			m.metrics.errors.Add(r.Context(), 1, attrs)
		}
		if r.ContentLength >= 0 {
			m.metrics.requestBytes.Record(r.Context(), r.ContentLength, attrs)
		}
		m.metrics.responseBytes.Record(r.Context(), recorder.bytes, attrs)
		m.metrics.duration.Record(r.Context(), time.Since(started).Seconds(), attrs)
		m.recordVisit(r.Header.Get("X-Word-Slide-Visitor"))
	})
}

func (m *middleware) recordVisit(visitor string) {
	if len(visitor) < 16 || len(visitor) > 100 {
		return
	}
	day := time.Now().UTC().Format("2006-01-02")
	hash := hmac.New(sha256.New, m.secret)
	_, _ = hash.Write([]byte(visitor))
	digest := hex.EncodeToString(hash.Sum(nil))
	cacheKey := day + ":" + digest
	if _, loaded := m.seen.LoadOrStore(cacheKey, struct{}{}); loaded {
		return
	}
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		var inserted string
		err := m.db.QueryRow(ctx, `INSERT INTO "ApiVisit" ("day","visitorDigest") VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING "visitorDigest"`, day, digest).Scan(&inserted)
		if err == nil {
			m.metrics.uniqueVisits.Add(ctx, 1, metric.WithAttributes(attribute.String("visit.day", day)))
		} else if !errors.Is(err, pgx.ErrNoRows) {
			m.seen.Delete(cacheKey)
		}
	}()
}
