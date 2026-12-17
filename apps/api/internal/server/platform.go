package server

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"net/http"
	"sort"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/games/rundown"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/platform"
)

type matchRecord struct {
	ID, GameID, RulesVersion, Status string
	Revision                         int64
	CurrentPlayerID                  *string
	Configuration, State             []byte
	UpdatedAt                        time.Time
}

func defaultPlayerPortrait(player *platform.PlayerSummary) {
	player.AvatarID = "victorian_male_01"
	player.AvatarBackground = "violet"
}

func scanMatch(row pgx.Row) (matchRecord, error) {
	var value matchRecord
	err := row.Scan(&value.ID, &value.GameID, &value.RulesVersion, &value.Status, &value.Revision, &value.CurrentPlayerID, &value.Configuration, &value.State, &value.UpdatedAt)
	return value, err
}

func (server *Server) matchRecord(ctx context.Context, id, viewerID string) (matchRecord, error) {
	return scanMatch(server.db.QueryRow(ctx, `SELECT m."id",m."game_id",m."rules_version",m."status",m."revision",m."current_participant_id",m."configuration_json",m."state_json",m."updated_at" FROM "platform_matches" m JOIN "platform_match_participants" p ON p."match_id"=m."id" WHERE m."id"=$1 AND p."player_id"=$2`, id, viewerID))
}

func (server *Server) matchParticipants(ctx context.Context, id string) ([]platform.MatchParticipant, error) {
	rows, err := server.db.Query(ctx, `SELECT p."player_id",u."alias",p."seat_index",p."invitation_status" FROM "platform_match_participants" p JOIN "Player" u ON u."id"=p."player_id"::text WHERE p."match_id"=$1 ORDER BY p."seat_index"`, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := []platform.MatchParticipant{}
	for rows.Next() {
		var item platform.MatchParticipant
		if err := rows.Scan(&item.Player.PlayerID, &item.Player.DisplayName, &item.SeatIndex, &item.InvitationStatus); err != nil {
			return nil, err
		}
		defaultPlayerPortrait(&item.Player)
		result = append(result, item)
	}
	return result, rows.Err()
}

func (server *Server) platformMatchDetail(ctx context.Context, record matchRecord, viewerID string) (platform.MatchDetail, error) {
	participants, err := server.matchParticipants(ctx, record.ID)
	if err != nil {
		return platform.MatchDetail{}, err
	}
	state := json.RawMessage(record.State)
	if record.GameID == "run-down" && len(record.State) > 2 {
		var authoritative rundown.State
		if err := json.Unmarshal(record.State, &authoritative); err != nil {
			return platform.MatchDetail{}, err
		}
		view, err := json.Marshal(rundown.PublicView(authoritative, viewerID))
		if err != nil {
			return platform.MatchDetail{}, err
		}
		state = view
	}
	return platform.MatchDetail{MatchSummary: platform.MatchSummary{ID: record.ID, GameID: record.GameID, RulesVersion: record.RulesVersion, Status: platform.MatchStatus(record.Status), Revision: record.Revision, CurrentParticipantID: record.CurrentPlayerID, Participants: participants, UpdatedAt: record.UpdatedAt}, Configuration: json.RawMessage(record.Configuration), State: state}, nil
}

func (server *Server) writePlatformMatch(response http.ResponseWriter, request *http.Request, id string, viewer authenticatedPlayer, status int) {
	record, err := server.matchRecord(request.Context(), id, viewer.ID)
	if errors.Is(err, pgx.ErrNoRows) {
		server.fail(response, &apiError{Status: 404, Message: "Match not found"})
		return
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	detail, err := server.platformMatchDetail(request.Context(), record, viewer.ID)
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, status, detail)
}

func (server *Server) createPlatformMatch(response http.ResponseWriter, request *http.Request) {
	viewer, err := server.authenticate(request)
	if err != nil {
		server.fail(response, err)
		return
	}
	var body platform.CreateMatchRequest
	if err = decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	if body.GameID != "run-down" || body.RulesVersion != rundown.RulesVersion {
		server.fail(response, &apiError{Status: 400, Message: "Only the current Run Down rules are available in this server-authoritative slice"})
		return
	}
	if len(body.InvitedPlayerIDs) < 1 || len(body.InvitedPlayerIDs) > 3 || strings.TrimSpace(body.IdempotencyKey) == "" || len(body.IdempotencyKey) > 128 {
		server.fail(response, &apiError{Status: 400, Message: "Run Down requires one to three invitees and an idempotency key"})
		return
	}
	var config any
	if len(body.Configuration) == 0 || json.Unmarshal(body.Configuration, &config) != nil {
		server.fail(response, &apiError{Status: 400, Message: "Configuration must be valid JSON"})
		return
	}
	seen := map[string]bool{viewer.ID: true}
	for _, id := range body.InvitedPlayerIDs {
		if !developmentKeyPattern.MatchString(id) || seen[id] {
			server.fail(response, &apiError{Status: 400, Message: "Invitees must be unique player IDs"})
			return
		}
		seen[id] = true
	}
	var existing string
	err = server.db.QueryRow(request.Context(), `SELECT "id" FROM "platform_matches" WHERE "creator_player_id"=$1 AND "creator_idempotency_key"=$2`, viewer.ID, body.IdempotencyKey).Scan(&existing)
	if err == nil {
		server.writePlatformMatch(response, request, existing, viewer, http.StatusOK)
		return
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		server.fail(response, err)
		return
	}
	tx, err := server.db.Begin(request.Context())
	if err != nil {
		server.fail(response, err)
		return
	}
	defer func() { _ = tx.Rollback(request.Context()) }()
	for _, id := range body.InvitedPlayerIDs {
		var exists bool
		if err = tx.QueryRow(request.Context(), `SELECT EXISTS(SELECT 1 FROM "Player" WHERE "id"=$1)`, id).Scan(&exists); err != nil || !exists {
			if err == nil {
				err = &apiError{Status: 404, Message: "An invited player was not found"}
			}
			server.fail(response, err)
			return
		}
	}
	id := newID()
	_, err = tx.Exec(request.Context(), `INSERT INTO "platform_matches" ("id","creator_player_id","creator_idempotency_key","game_id","rules_version","status","configuration_json","state_json") VALUES ($1,$2,$3,$4,$5,'invited',$6,'{}'::jsonb)`, id, viewer.ID, body.IdempotencyKey, body.GameID, body.RulesVersion, body.Configuration)
	if err == nil {
		_, err = tx.Exec(request.Context(), `INSERT INTO "platform_match_participants" ("match_id","player_id","seat_index","invitation_status","joined_at") VALUES ($1,$2,0,'accepted',NOW())`, id, viewer.ID)
	}
	for index, invited := range body.InvitedPlayerIDs {
		if err != nil {
			break
		}
		_, err = tx.Exec(request.Context(), `INSERT INTO "platform_match_participants" ("match_id","player_id","seat_index","invitation_status") VALUES ($1,$2,$3,'pending')`, id, invited, index+1)
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	if err = tx.Commit(request.Context()); err != nil {
		server.fail(response, err)
		return
	}
	server.writePlatformMatch(response, request, id, viewer, http.StatusCreated)
}

func (server *Server) listPlatformMatches(response http.ResponseWriter, request *http.Request) {
	viewer, err := server.authenticate(request)
	if err != nil {
		server.fail(response, err)
		return
	}
	rows, err := server.db.Query(request.Context(), `SELECT m."id",m."game_id",m."rules_version",m."status",m."revision",m."current_participant_id",m."configuration_json",m."state_json",m."updated_at" FROM "platform_matches" m JOIN "platform_match_participants" p ON p."match_id"=m."id" WHERE p."player_id"=$1 ORDER BY m."updated_at" DESC LIMIT 100`, viewer.ID)
	if err != nil {
		server.fail(response, err)
		return
	}
	defer rows.Close()
	result := []platform.MatchSummary{}
	for rows.Next() {
		record, err := scanMatch(rows)
		if err != nil {
			server.fail(response, err)
			return
		}
		detail, err := server.platformMatchDetail(request.Context(), record, viewer.ID)
		if err != nil {
			server.fail(response, err)
			return
		}
		result = append(result, detail.MatchSummary)
	}
	writeJSON(response, http.StatusOK, result)
}

func (server *Server) getPlatformMatch(response http.ResponseWriter, request *http.Request) {
	viewer, err := server.authenticate(request)
	if err != nil {
		server.fail(response, err)
		return
	}
	server.writePlatformMatch(response, request, request.PathValue("matchId"), viewer, http.StatusOK)
}

type invitationDecision struct {
	Decision string `json:"decision"`
}

func (server *Server) decidePlatformInvitation(response http.ResponseWriter, request *http.Request) {
	viewer, err := server.authenticate(request)
	if err != nil {
		server.fail(response, err)
		return
	}
	var body invitationDecision
	if err = decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	if body.Decision != "accepted" && body.Decision != "declined" {
		server.fail(response, &apiError{Status: 400, Message: "Decision must be accepted or declined"})
		return
	}
	tx, err := server.db.Begin(request.Context())
	if err != nil {
		server.fail(response, err)
		return
	}
	defer func() { _ = tx.Rollback(request.Context()) }()
	id := request.PathValue("matchId")
	var status string
	err = tx.QueryRow(request.Context(), `SELECT m."status" FROM "platform_matches" m JOIN "platform_match_participants" p ON p."match_id"=m."id" WHERE m."id"=$1 AND p."player_id"=$2 AND p."invitation_status"='pending' FOR UPDATE OF m`, id, viewer.ID).Scan(&status)
	if errors.Is(err, pgx.ErrNoRows) {
		server.fail(response, &apiError{Status: 409, Message: "This invitation is no longer pending"})
		return
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	_, err = tx.Exec(request.Context(), `UPDATE "platform_match_participants" SET "invitation_status"=$3,"joined_at"=CASE WHEN $3='accepted' THEN NOW() ELSE NULL END WHERE "match_id"=$1 AND "player_id"=$2`, id, viewer.ID, body.Decision)
	if err != nil {
		server.fail(response, err)
		return
	}
	if body.Decision == "declined" {
		_, err = tx.Exec(request.Context(), `UPDATE "platform_matches" SET "status"='declined',"updated_at"=NOW() WHERE "id"=$1`, id)
	} else {
		var pending int
		if err = tx.QueryRow(request.Context(), `SELECT COUNT(*) FROM "platform_match_participants" WHERE "match_id"=$1 AND "invitation_status"='pending'`, id).Scan(&pending); err == nil && pending == 0 {
			rows, qerr := tx.Query(request.Context(), `SELECT p."player_id",u."alias" FROM "platform_match_participants" p JOIN "Player" u ON u."id"=p."player_id"::text WHERE p."match_id"=$1 ORDER BY p."seat_index"`, id)
			if qerr != nil {
				err = qerr
			} else {
				participants := []rundown.Participant{}
				for rows.Next() {
					var participant rundown.Participant
					if qerr = rows.Scan(&participant.PlayerID, &participant.DisplayName); qerr != nil {
						break
					}
					participants = append(participants, participant)
				}
				rows.Close()
				if qerr != nil {
					err = qerr
				} else {
					var seed [32]byte
					_, qerr = rand.Read(seed[:])
					if qerr == nil {
						var state rundown.State
						state, qerr = rundown.NewState(participants, seed)
						if qerr == nil {
							encoded, _ := json.Marshal(state)
							_, qerr = tx.Exec(request.Context(), `UPDATE "platform_matches" SET "status"='active',"state_json"=$2,"revision"=1,"updated_at"=NOW() WHERE "id"=$1`, id, encoded)
						}
					}
					err = qerr
				}
			}
		}
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	if err = tx.Commit(request.Context()); err != nil {
		server.fail(response, err)
		return
	}
	server.writePlatformMatch(response, request, id, viewer, http.StatusOK)
}

type runDownCommand struct {
	Type        string   `json:"type"`
	TileIDs     []string `json:"tileIds"`
	HiddenIndex *int     `json:"hiddenIndex,omitempty"`
}

func (server *Server) submitPlatformTurn(response http.ResponseWriter, request *http.Request) {
	viewer, err := server.authenticate(request)
	if err != nil {
		server.fail(response, err)
		return
	}
	var body platform.SubmitTurnRequest
	if err = decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	if strings.TrimSpace(body.IdempotencyKey) == "" {
		server.fail(response, &apiError{Status: 400, Message: "An idempotency key is required"})
		return
	}
	id := request.PathValue("matchId")
	var duplicate bool
	err = server.db.QueryRow(request.Context(), `SELECT EXISTS(SELECT 1 FROM "platform_match_turns" WHERE "match_id"=$1 AND "player_id"=$2 AND "idempotency_key"=$3)`, id, viewer.ID, body.IdempotencyKey).Scan(&duplicate)
	if err != nil {
		server.fail(response, err)
		return
	}
	if duplicate {
		server.writePlatformMatch(response, request, id, viewer, http.StatusOK)
		return
	}
	tx, err := server.db.Begin(request.Context())
	if err != nil {
		server.fail(response, err)
		return
	}
	defer func() { _ = tx.Rollback(request.Context()) }()
	record, err := scanMatch(tx.QueryRow(request.Context(), `SELECT m."id",m."game_id",m."rules_version",m."status",m."revision",m."current_participant_id",m."configuration_json",m."state_json",m."updated_at" FROM "platform_matches" m JOIN "platform_match_participants" p ON p."match_id"=m."id" WHERE m."id"=$1 AND p."player_id"=$2 FOR UPDATE OF m`, id, viewer.ID))
	if errors.Is(err, pgx.ErrNoRows) {
		server.fail(response, &apiError{Status: 404, Message: "Match not found"})
		return
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	if record.Status != "active" {
		server.fail(response, &apiError{Status: 409, Message: "Match is not active"})
		return
	}
	if body.ExpectedRevision != record.Revision {
		server.fail(response, &apiError{Status: 409, Message: "Match revision is stale"})
		return
	}
	var command runDownCommand
	if json.Unmarshal(body.Command, &command) != nil || (command.Type != "confirm-setup" && command.Type != "play" && command.Type != "play-hidden" && command.Type != "pick-up") {
		server.fail(response, &apiError{Status: 400, Message: "Run Down command must be confirm-setup, play, play-hidden, or pick-up"})
		return
	}
	var state rundown.State
	if err = json.Unmarshal(record.State, &state); err != nil {
		server.fail(response, err)
		return
	}
	switch command.Type {
	case "confirm-setup":
		state, err = rundown.ConfirmSetup(state, viewer.ID, command.TileIDs)
	case "play":
		state, err = rundown.Play(state, viewer.ID, command.TileIDs)
	case "play-hidden":
		if command.HiddenIndex == nil {
			err = errors.New("a hidden tile position is required")
		} else {
			state, err = rundown.PlayHidden(state, viewer.ID, *command.HiddenIndex)
		}
	case "pick-up":
		state, err = rundown.PickUp(state, viewer.ID)
	}
	if err != nil {
		server.fail(response, &apiError{Status: 422, Message: err.Error()})
		return
	}
	encoded, _ := json.Marshal(state)
	nextRevision := record.Revision + 1
	var current *string
	if state.CurrentPlayerID != "" {
		current = &state.CurrentPlayerID
	}
	_, err = tx.Exec(request.Context(), `INSERT INTO "platform_match_turns" ("match_id","revision","player_id","idempotency_key","command_json","result_state_json") VALUES ($1,$2,$3,$4,$5,$6)`, id, nextRevision, viewer.ID, body.IdempotencyKey, body.Command, encoded)
	if err == nil {
		status := "active"
		if state.Phase == "finished" {
			status = "complete"
		}
		_, err = tx.Exec(request.Context(), `UPDATE "platform_matches" SET "revision"=$2,"state_json"=$3,"current_participant_id"=$4,"status"=$5,"updated_at"=NOW() WHERE "id"=$1`, id, nextRevision, encoded, current, status)
	}
	if err == nil && state.Phase == "finished" {
		for _, participant := range state.Players {
			won := 0
			if participant.PlayerID == state.WinnerPlayerID {
				won = 1
			}
			_, err = tx.Exec(request.Context(), `INSERT INTO "platform_careers" ("player_id","game_id","progress_json","revision") VALUES ($1,'run-down',jsonb_build_object('gamesCompleted',1,'wins',$2),1) ON CONFLICT ("player_id","game_id") DO UPDATE SET "progress_json"=jsonb_build_object('gamesCompleted',COALESCE(("platform_careers"."progress_json"->>'gamesCompleted')::int,0)+1,'wins',COALESCE(("platform_careers"."progress_json"->>'wins')::int,0)+$2),"revision"="platform_careers"."revision"+1,"updated_at"=NOW()`, participant.PlayerID, won)
			if err != nil {
				break
			}
		}
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	if err = tx.Commit(request.Context()); err != nil {
		server.fail(response, err)
		return
	}
	server.writePlatformMatch(response, request, id, viewer, http.StatusOK)
}

func (server *Server) listPlatformCareers(response http.ResponseWriter, request *http.Request) {
	viewer, err := server.authenticate(request)
	if err != nil {
		server.fail(response, err)
		return
	}
	rows, err := server.db.Query(request.Context(), `SELECT "player_id","game_id","revision","progress_json","updated_at" FROM "platform_careers" WHERE "player_id"=$1 ORDER BY "game_id"`, viewer.ID)
	if err != nil {
		server.fail(response, err)
		return
	}
	defer rows.Close()
	result := []platform.CareerSummary{}
	for rows.Next() {
		var item platform.CareerSummary
		var progress []byte
		if err = rows.Scan(&item.PlayerID, &item.GameID, &item.Revision, &progress, &item.UpdatedAt); err != nil {
			server.fail(response, err)
			return
		}
		item.Progress = progress
		result = append(result, item)
	}
	writeJSON(response, 200, result)
}

func orderedPlayerIDs(left, right string) (string, string) {
	values := []string{left, right}
	sort.Strings(values)
	return values[0], values[1]
}

func (server *Server) listPlatformFriends(response http.ResponseWriter, request *http.Request) {
	viewer, err := server.authenticate(request)
	if err != nil {
		server.fail(response, err)
		return
	}
	rows, err := server.db.Query(request.Context(), `SELECT p."id",p."alias",f."created_at" FROM "platform_friendships" f JOIN "Player" p ON p."id"=(CASE WHEN f."player_low_id"=$1 THEN f."player_high_id" ELSE f."player_low_id" END)::text WHERE f."player_low_id"=$1 OR f."player_high_id"=$1 ORDER BY p."alias"`, viewer.ID)
	if err != nil {
		server.fail(response, err)
		return
	}
	defer rows.Close()
	result := []platform.FriendSummary{}
	for rows.Next() {
		var item platform.FriendSummary
		if err = rows.Scan(&item.Player.PlayerID, &item.Player.DisplayName, &item.SinceAt); err != nil {
			server.fail(response, err)
			return
		}
		defaultPlayerPortrait(&item.Player)
		result = append(result, item)
	}
	writeJSON(response, 200, result)
}

func (server *Server) listPlatformFriendInvitations(response http.ResponseWriter, request *http.Request) {
	viewer, err := server.authenticate(request)
	if err != nil {
		server.fail(response, err)
		return
	}
	rows, err := server.db.Query(request.Context(), `SELECT i."id",CASE WHEN i."recipient_player_id"=$1 THEN 'incoming' ELSE 'outgoing' END,p."id",p."alias",i."status",i."created_at" FROM "platform_friend_invitations" i JOIN "Player" p ON p."id"=(CASE WHEN i."recipient_player_id"=$1 THEN i."sender_player_id" ELSE i."recipient_player_id" END)::text WHERE (i."recipient_player_id"=$1 OR i."sender_player_id"=$1) AND i."status"='pending' ORDER BY i."created_at" DESC LIMIT 100`, viewer.ID)
	if err != nil {
		server.fail(response, err)
		return
	}
	defer rows.Close()
	result := []platform.FriendInvitationSummary{}
	for rows.Next() {
		var item platform.FriendInvitationSummary
		if err = rows.Scan(&item.InvitationID, &item.Direction, &item.Player.PlayerID, &item.Player.DisplayName, &item.Status, &item.CreatedAt); err != nil {
			server.fail(response, err)
			return
		}
		defaultPlayerPortrait(&item.Player)
		result = append(result, item)
	}
	writeJSON(response, http.StatusOK, result)
}

func (server *Server) createPlatformFriendInvitation(response http.ResponseWriter, request *http.Request) {
	viewer, err := server.authenticate(request)
	if err != nil {
		server.fail(response, err)
		return
	}
	var body platform.FriendInvitationRequest
	if err = decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	if body.IdempotencyKey == "" {
		server.fail(response, &apiError{Status: 400, Message: "An idempotency key is required"})
		return
	}
	var target player
	err = server.db.QueryRow(request.Context(), `SELECT "id","alias","friendCode" FROM "Player" WHERE "friendCode"=$1`, body.FriendCode).Scan(&target.ID, &target.Alias, &target.FriendCode)
	if errors.Is(err, pgx.ErrNoRows) {
		server.fail(response, &apiError{Status: 404, Message: "Friend code not found"})
		return
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	if target.ID == viewer.ID {
		server.fail(response, &apiError{Status: 400, Message: "You cannot invite yourself"})
		return
	}
	id := newID()
	var createdAt time.Time
	err = server.db.QueryRow(request.Context(), `INSERT INTO "platform_friend_invitations" ("id","sender_player_id","recipient_player_id","status","idempotency_key") VALUES ($1,$2,$3,'pending',$4) ON CONFLICT ("sender_player_id","idempotency_key") DO UPDATE SET "idempotency_key"=EXCLUDED."idempotency_key" RETURNING "id","created_at"`, id, viewer.ID, target.ID, body.IdempotencyKey).Scan(&id, &createdAt)
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, 201, platform.FriendInvitationSummary{InvitationID: id, Direction: "outgoing", Player: platform.PlayerSummary{PlayerID: target.ID, DisplayName: target.Alias, AvatarID: "victorian_male_01", AvatarBackground: "violet"}, Status: platform.InvitationPending, CreatedAt: createdAt})
}

func (server *Server) decidePlatformFriendInvitation(response http.ResponseWriter, request *http.Request) {
	viewer, err := server.authenticate(request)
	if err != nil {
		server.fail(response, err)
		return
	}
	var body invitationDecision
	if err = decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	if body.Decision != "accepted" && body.Decision != "declined" {
		server.fail(response, &apiError{Status: 400, Message: "Decision must be accepted or declined"})
		return
	}
	tx, err := server.db.Begin(request.Context())
	if err != nil {
		server.fail(response, err)
		return
	}
	defer func() { _ = tx.Rollback(request.Context()) }()
	var sender string
	err = tx.QueryRow(request.Context(), `UPDATE "platform_friend_invitations" SET "status"=$3,"resolved_at"=NOW() WHERE "id"=$1 AND "recipient_player_id"=$2 AND "status"='pending' RETURNING "sender_player_id"`, request.PathValue("invitationId"), viewer.ID, body.Decision).Scan(&sender)
	if errors.Is(err, pgx.ErrNoRows) {
		server.fail(response, &apiError{Status: 409, Message: "Friend invitation is no longer pending"})
		return
	}
	if err == nil && body.Decision == "accepted" {
		low, high := orderedPlayerIDs(sender, viewer.ID)
		_, err = tx.Exec(request.Context(), `INSERT INTO "platform_friendships" ("player_low_id","player_high_id") VALUES ($1,$2) ON CONFLICT DO NOTHING`, low, high)
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	if err = tx.Commit(request.Context()); err != nil {
		server.fail(response, err)
		return
	}
	response.WriteHeader(204)
}
