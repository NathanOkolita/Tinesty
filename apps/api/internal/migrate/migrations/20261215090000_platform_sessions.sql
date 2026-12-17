CREATE TABLE "platform_auth_sessions" (
  "id" UUID PRIMARY KEY,
  "family_id" UUID NOT NULL,
  "player_id" TEXT NOT NULL REFERENCES "Player"("id") ON DELETE CASCADE,
  "access_token_digest" TEXT NOT NULL UNIQUE,
  "refresh_token_digest" TEXT NOT NULL UNIQUE,
  "access_expires_at" TIMESTAMPTZ NOT NULL,
  "refresh_expires_at" TIMESTAMPTZ NOT NULL,
  "refresh_consumed_at" TIMESTAMPTZ,
  "revoked_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "last_used_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX "platform_auth_sessions_player_idx" ON "platform_auth_sessions" ("player_id", "revoked_at");
CREATE INDEX "platform_auth_sessions_family_idx" ON "platform_auth_sessions" ("family_id", "created_at" DESC);
