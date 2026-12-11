package migrate

import (
	"context"
	"embed"
	"fmt"
	"io/fs"
	"sort"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed migrations/*.sql
var migrationFiles embed.FS

func Apply(ctx context.Context, pool *pgxpool.Pool) error {
	connection, err := pool.Acquire(ctx)
	if err != nil {
		return err
	}
	defer connection.Release()
	const advisoryLockID int64 = 846_496_526_315_849
	if _, err := connection.Exec(ctx, "SELECT pg_advisory_lock($1)", advisoryLockID); err != nil {
		return fmt.Errorf("acquire migration lock: %w", err)
	}
	defer func() {
		_, _ = connection.Exec(context.Background(), "SELECT pg_advisory_unlock($1)", advisoryLockID)
	}()

	if _, err := connection.Exec(ctx, `CREATE TABLE IF NOT EXISTS "_word_shuffle_migrations" ("name" TEXT PRIMARY KEY, "appliedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW())`); err != nil {
		return fmt.Errorf("create migration table: %w", err)
	}
	entries, err := fs.ReadDir(migrationFiles, "migrations")
	if err != nil {
		return err
	}
	sort.Slice(entries, func(left, right int) bool { return entries[left].Name() < entries[right].Name() })
	for _, entry := range entries {
		name := strings.TrimSuffix(entry.Name(), ".sql")
		var applied bool
		if err := connection.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM "_word_shuffle_migrations" WHERE "name" = $1)`, name).Scan(&applied); err != nil {
			return err
		}
		if applied {
			continue
		}

		var prismaTableExists bool
		if err := connection.QueryRow(ctx, `SELECT to_regclass('public._prisma_migrations') IS NOT NULL`).Scan(&prismaTableExists); err != nil {
			return err
		}
		if prismaTableExists {
			var prismaApplied bool
			if err := connection.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM "_prisma_migrations" WHERE "migration_name" = $1 AND "finished_at" IS NOT NULL AND "rolled_back_at" IS NULL)`, name).Scan(&prismaApplied); err != nil {
				return err
			}
			if prismaApplied {
				if _, err := connection.Exec(ctx, `INSERT INTO "_word_shuffle_migrations" ("name") VALUES ($1)`, name); err != nil {
					return err
				}
				continue
			}
		}

		contents, err := fs.ReadFile(migrationFiles, "migrations/"+entry.Name())
		if err != nil {
			return err
		}
		tx, err := connection.Begin(ctx)
		if err != nil {
			return err
		}
		results, err := tx.Conn().PgConn().Exec(ctx, string(contents)).ReadAll()
		if err != nil {
			_ = tx.Rollback(ctx)
			return fmt.Errorf("apply migration %s: %w", name, err)
		}
		for _, result := range results {
			if result.Err != nil {
				_ = tx.Rollback(ctx)
				return fmt.Errorf("apply migration %s: %w", name, result.Err)
			}
		}
		if _, err := tx.Exec(ctx, `INSERT INTO "_word_shuffle_migrations" ("name") VALUES ($1)`, name); err != nil {
			_ = tx.Rollback(ctx)
			return err
		}
		if err := tx.Commit(ctx); err != nil {
			return err
		}
	}
	return nil
}
