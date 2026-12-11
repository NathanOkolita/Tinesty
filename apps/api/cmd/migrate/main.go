package main

import (
	"context"
	"log/slog"
	"net/url"
	"os"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/migrate"
)

func main() {
	databaseURL := normalizePostgresURL(os.Getenv("DATABASE_URL"))
	if databaseURL == "" {
		slog.Error("DATABASE_URL is required")
		os.Exit(1)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
	defer cancel()
	config, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		slog.Error("configure database", "error", err)
		os.Exit(1)
	}
	config.MaxConns = 1
	config.MinConns = 0
	pool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		slog.Error("create migration connection", "error", err)
		os.Exit(1)
	}
	defer pool.Close()
	if err := pool.Ping(ctx); err != nil {
		slog.Error("connect to database", "error", err)
		os.Exit(1)
	}
	if err := migrate.Apply(ctx, pool); err != nil {
		slog.Error("apply database migrations", "error", err)
		os.Exit(1)
	}
	slog.Info("database migrations complete")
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
