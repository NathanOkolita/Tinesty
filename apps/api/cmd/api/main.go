package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/migrate"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/observability"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/server"
	"github.com/prometheus/client_golang/prometheus/promhttp"
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	databaseURL := postgresURL(os.Getenv("DATABASE_URL"))
	if databaseURL == "" {
		slog.Error("DATABASE_URL is required")
		os.Exit(1)
	}
	poolConfig, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		slog.Error("configure database", "error", err)
		os.Exit(1)
	}
	maxConnections := envPositiveInt("DB_MAX_CONNS", 20)
	minIdleConnections := envPositiveInt("DB_MIN_IDLE_CONNS", 2)
	if minIdleConnections > maxConnections {
		minIdleConnections = maxConnections
	}
	poolConfig.MaxConns = int32(maxConnections)
	poolConfig.MinIdleConns = int32(minIdleConnections)
	poolConfig.MaxConnLifetime = 30 * time.Minute
	poolConfig.MaxConnIdleTime = 5 * time.Minute
	poolConfig.HealthCheckPeriod = 30 * time.Second
	pool, err := pgxpool.NewWithConfig(ctx, poolConfig)
	if err != nil {
		slog.Error("create database pool", "error", err)
		os.Exit(1)
	}
	defer pool.Close()
	if err := pool.Ping(ctx); err != nil {
		slog.Error("connect to database", "error", err)
		os.Exit(1)
	}
	if envBool("DB_AUTO_MIGRATE", true) {
		if err := migrate.Apply(ctx, pool); err != nil {
			slog.Error("apply database migrations", "error", err)
			os.Exit(1)
		}
	}
	metricProvider, err := observability.Setup()
	if err != nil {
		slog.Error("configure OpenTelemetry metrics", "error", err)
		os.Exit(1)
	}
	defer func() { _ = metricProvider.Shutdown(context.Background()) }()
	config := server.ConfigFromEnvironment()

	port := os.Getenv("API_PORT")
	if port == "" {
		port = os.Getenv("PORT")
	}
	if port == "" {
		port = "3001"
	}
	httpServer := &http.Server{
		Addr:              ":" + port,
		Handler:           observability.Wrap(server.New(pool, config), pool, config.IdentitySecret),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      20 * time.Second,
		IdleTimeout:       75 * time.Second,
	}
	metricsServer := &http.Server{Addr: ":9464", Handler: promhttp.Handler(), ReadHeaderTimeout: 5 * time.Second}
	go func() {
		slog.Info("OpenTelemetry metrics listening", "address", metricsServer.Addr)
		if err := metricsServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("metrics server", "error", err)
		}
	}()

	go func() {
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := httpServer.Shutdown(shutdownCtx); err != nil {
			slog.Error("HTTP shutdown", "error", err)
		}
		_ = metricsServer.Shutdown(shutdownCtx)
	}()

	slog.Info("Tinesty API listening", "address", httpServer.Addr)
	if err := httpServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		slog.Error("HTTP server", "error", err)
		os.Exit(1)
	}
}

func postgresURL(value string) string {
	parsed, err := url.Parse(value)
	if err != nil {
		return value
	}
	query := parsed.Query()
	// `schema` is a Prisma client option, not a PostgreSQL connection setting.
	query.Del("schema")
	parsed.RawQuery = query.Encode()
	return parsed.String()
}

func envPositiveInt(key string, fallback int) int {
	value, err := strconv.Atoi(os.Getenv(key))
	if err != nil || value < 1 {
		return fallback
	}
	return value
}

func envBool(key string, fallback bool) bool {
	value := os.Getenv(key)
	if value == "" {
		return fallback
	}
	parsed, err := strconv.ParseBool(value)
	if err != nil {
		return fallback
	}
	return parsed
}
