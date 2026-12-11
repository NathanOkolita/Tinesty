package outbox

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	MaxAttempts = 8
	lockExpiry  = 5 * time.Minute
)

type Event struct {
	ID       int64
	Topic    string
	Payload  json.RawMessage
	Attempts int
}

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool}
}

func (repository *Repository) Claim(ctx context.Context, workerID string) (*Event, error) {
	tx, err := repository.pool.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	row := tx.QueryRow(ctx, `
WITH candidate AS (
    SELECT "id"
    FROM "OutboxEvent"
    WHERE "deliveredAt" IS NULL
      AND "failedAt" IS NULL
      AND "availableAt" <= NOW()
      AND ("lockedAt" IS NULL OR "lockedAt" < NOW() - $1::interval)
    ORDER BY "availableAt", "id"
    FOR UPDATE SKIP LOCKED
    LIMIT 1
)
UPDATE "OutboxEvent" event
SET "lockedAt" = NOW(), "lockedBy" = $2, "attempts" = "attempts" + 1
FROM candidate
WHERE event."id" = candidate."id"
RETURNING event."id", event."topic", event."payload", event."attempts"`,
		fmt.Sprintf("%d seconds", int(lockExpiry.Seconds())), workerID)
	event := &Event{}
	if err := row.Scan(&event.ID, &event.Topic, &event.Payload, &event.Attempts); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, tx.Commit(ctx)
		}
		return nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return event, nil
}

func (repository *Repository) Delivered(ctx context.Context, id int64, workerID string) error {
	result, err := repository.pool.Exec(ctx, `
UPDATE "OutboxEvent"
SET "deliveredAt" = NOW(), "lockedAt" = NULL, "lockedBy" = NULL, "lastError" = NULL
WHERE "id" = $1 AND "lockedBy" = $2 AND "deliveredAt" IS NULL AND "failedAt" IS NULL`, id, workerID)
	if err != nil {
		return err
	}
	if result.RowsAffected() != 1 {
		return fmt.Errorf("outbox event %d is no longer leased by this worker", id)
	}
	return nil
}

func (repository *Repository) Failed(
	ctx context.Context, event Event, workerID string, dispatchError error,
) error {
	errorText := dispatchError.Error()
	if len(errorText) > 1000 {
		errorText = errorText[:1000]
	}
	if event.Attempts >= MaxAttempts {
		_, err := repository.pool.Exec(ctx, `
UPDATE "OutboxEvent"
SET "failedAt" = NOW(), "lockedAt" = NULL, "lockedBy" = NULL, "lastError" = $3
WHERE "id" = $1 AND "lockedBy" = $2`, event.ID, workerID, errorText)
		return err
	}
	_, err := repository.pool.Exec(ctx, `
UPDATE "OutboxEvent"
SET "availableAt" = NOW() + $3::interval,
    "lockedAt" = NULL, "lockedBy" = NULL, "lastError" = $4
WHERE "id" = $1 AND "lockedBy" = $2`,
		event.ID, workerID, fmt.Sprintf("%d seconds", int(RetryDelay(event.Attempts).Seconds())), errorText)
	return err
}

func RetryDelay(attempt int) time.Duration {
	if attempt < 1 {
		attempt = 1
	}
	delay := time.Second * time.Duration(1<<min(attempt, 10))
	if delay > 15*time.Minute {
		return 15 * time.Minute
	}
	return delay
}
