CREATE TABLE "OutboxEvent" (
    "id" BIGSERIAL PRIMARY KEY,
    "topic" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "availableAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lockedAt" TIMESTAMPTZ,
    "lockedBy" TEXT,
    "deliveredAt" TIMESTAMPTZ,
    "failedAt" TIMESTAMPTZ,
    "lastError" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "OutboxEvent_attempts_nonnegative" CHECK ("attempts" >= 0)
);

CREATE INDEX "OutboxEvent_ready_idx"
    ON "OutboxEvent" ("availableAt", "id")
    WHERE "deliveredAt" IS NULL AND "failedAt" IS NULL;

CREATE OR REPLACE FUNCTION notify_tinesty_outbox() RETURNS trigger AS $$
BEGIN
    PERFORM pg_notify('tinesty_outbox', NEW."id"::text);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "OutboxEvent_notify"
    AFTER INSERT ON "OutboxEvent"
    FOR EACH ROW EXECUTE FUNCTION notify_tinesty_outbox();
