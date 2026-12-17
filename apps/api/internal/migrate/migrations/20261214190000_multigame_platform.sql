CREATE TABLE "platform_matches" (
  "id" UUID PRIMARY KEY,
  "creator_player_id" UUID NOT NULL,
  "creator_idempotency_key" TEXT NOT NULL,
  "game_id" TEXT NOT NULL,
  "rules_version" TEXT NOT NULL,
  "status" TEXT NOT NULL CHECK ("status" IN ('invited', 'active', 'complete', 'declined', 'canceled')),
  "current_participant_id" UUID,
  "revision" BIGINT NOT NULL DEFAULT 0 CHECK ("revision" >= 0),
  "configuration_json" JSONB NOT NULL,
  "state_json" JSONB NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX "platform_matches_creator_idempotency_idx" ON "platform_matches" ("creator_player_id", "creator_idempotency_key");

CREATE TABLE "platform_match_participants" (
  "match_id" UUID NOT NULL REFERENCES "platform_matches"("id") ON DELETE CASCADE,
  "player_id" UUID NOT NULL,
  "seat_index" INTEGER NOT NULL CHECK ("seat_index" >= 0),
  "invitation_status" TEXT NOT NULL CHECK ("invitation_status" IN ('pending', 'accepted', 'declined')),
  "joined_at" TIMESTAMPTZ,
  PRIMARY KEY ("match_id", "player_id"),
  UNIQUE ("match_id", "seat_index")
);

ALTER TABLE "platform_matches"
  ADD CONSTRAINT "platform_matches_current_participant_fk"
  FOREIGN KEY ("id", "current_participant_id")
  REFERENCES "platform_match_participants"("match_id", "player_id")
  DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE "platform_match_turns" (
  "match_id" UUID NOT NULL REFERENCES "platform_matches"("id") ON DELETE CASCADE,
  "revision" BIGINT NOT NULL CHECK ("revision" > 0),
  "player_id" UUID NOT NULL,
  "idempotency_key" TEXT NOT NULL,
  "command_json" JSONB NOT NULL,
  "result_state_json" JSONB NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("match_id", "revision"),
  UNIQUE ("match_id", "player_id", "idempotency_key"),
  FOREIGN KEY ("match_id", "player_id") REFERENCES "platform_match_participants"("match_id", "player_id")
);

CREATE TABLE "platform_careers" (
  "player_id" UUID NOT NULL,
  "game_id" TEXT NOT NULL,
  "progress_json" JSONB NOT NULL,
  "revision" BIGINT NOT NULL DEFAULT 0 CHECK ("revision" >= 0),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("player_id", "game_id")
);

CREATE TABLE "platform_achievement_awards" (
  "player_id" UUID NOT NULL,
  "game_id" TEXT NOT NULL,
  "achievement_id" TEXT NOT NULL,
  "match_id" UUID REFERENCES "platform_matches"("id") ON DELETE SET NULL,
  "awarded_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("player_id", "game_id", "achievement_id")
);

CREATE TABLE "platform_friend_invitations" (
  "id" UUID PRIMARY KEY,
  "sender_player_id" UUID NOT NULL,
  "recipient_player_id" UUID NOT NULL,
  "status" TEXT NOT NULL CHECK ("status" IN ('pending', 'accepted', 'declined', 'canceled')),
  "idempotency_key" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "resolved_at" TIMESTAMPTZ,
  CHECK ("sender_player_id" <> "recipient_player_id"),
  UNIQUE ("sender_player_id", "idempotency_key")
);

CREATE TABLE "platform_friendships" (
  "player_low_id" UUID NOT NULL,
  "player_high_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("player_low_id", "player_high_id"),
  CHECK ("player_low_id" < "player_high_id")
);

CREATE INDEX "platform_matches_current_turn_idx" ON "platform_matches" ("current_participant_id", "status", "updated_at" DESC);
CREATE INDEX "platform_match_participants_player_idx" ON "platform_match_participants" ("player_id", "invitation_status", "match_id");
CREATE INDEX "platform_match_turns_player_idx" ON "platform_match_turns" ("player_id", "created_at" DESC);
CREATE INDEX "platform_friend_invitations_recipient_idx" ON "platform_friend_invitations" ("recipient_player_id", "status", "created_at" DESC);
