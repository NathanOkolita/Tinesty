package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/url"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/outbox"
)

const safetyScanInterval = 5 * time.Minute

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	databaseURL := normalizePostgresURL(os.Getenv("DATABASE_URL"))
	if databaseURL == "" {
		slog.Error("DATABASE_URL is required")
		os.Exit(1)
	}
	poolConfig, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		slog.Error("configure worker database", "error", err)
		os.Exit(1)
	}
	poolConfig.MaxConns = 4
	poolConfig.MinConns = 0
	pool, err := pgxpool.NewWithConfig(ctx, poolConfig)
	if err != nil {
		slog.Error("create worker database pool", "error", err)
		os.Exit(1)
	}
	defer pool.Close()
	if err := pool.Ping(ctx); err != nil {
		slog.Error("connect worker database", "error", err)
		os.Exit(1)
	}

	workerID, _ := os.Hostname()
	if workerID == "" {
		workerID = "tinesty-worker"
	}
	repository := outbox.NewRepository(pool)
	for ctx.Err() == nil {
		for {
			event, err := repository.Claim(ctx, workerID)
			if err != nil {
				slog.Error("claim outbox event", "error", err)
				break
			}
			if event == nil {
				break
			}
			if err := dispatch(*event); err != nil {
				slog.Error("dispatch outbox event", "id", event.ID, "topic", event.Topic, "error", err)
				if markErr := repository.Failed(ctx, *event, workerID, err); markErr != nil {
					slog.Error("record outbox failure", "id", event.ID, "error", markErr)
				}
				continue
			}
			if err := repository.Delivered(ctx, event.ID, workerID); err != nil {
				slog.Error("record outbox delivery", "id", event.ID, "error", err)
			}
		}
		waitForWakeup(ctx, databaseURL)
	}
}

func dispatch(event outbox.Event) error {
	switch event.Topic {
	case "system.probe":
		slog.Info("processed outbox probe", "id", event.ID)
		return nil
	default:
		return fmt.Errorf("unsupported outbox topic %q", event.Topic)
	}
}

func waitForWakeup(ctx context.Context, databaseURL string) {
	connection, err := pgx.Connect(ctx, databaseURL)
	if err != nil {
		slog.Error("connect outbox listener", "error", err)
		wait(ctx, 5*time.Second)
		return
	}
	defer connection.Close(context.Background())
	if _, err := connection.Exec(ctx, "LISTEN tinesty_outbox"); err != nil {
		slog.Error("listen for outbox events", "error", err)
		wait(ctx, 5*time.Second)
		return
	}
	waitCtx, cancel := context.WithTimeout(ctx, safetyScanInterval)
	defer cancel()
	if _, err := connection.WaitForNotification(waitCtx); err != nil &&
		!errors.Is(err, context.DeadlineExceeded) && !errors.Is(err, context.Canceled) {
		slog.Error("wait for outbox notification", "error", err)
	}
}

func wait(ctx context.Context, duration time.Duration) {
	timer := time.NewTimer(duration)
	defer timer.Stop()
	select {
	case <-ctx.Done():
	case <-timer.C:
	}
}

func normalizePostgresURL(value string) string {
	parsed, err := url.Parse(value)
	if err != nil {
		return value
	}
	query := parsed.Query()
	query.Del("schema")
	parsed.RawQuery = query.Encode()
	return parsed.String()
}
