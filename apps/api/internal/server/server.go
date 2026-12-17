package server

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"os"
	"regexp"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/auth"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/game"
)

type Config struct {
	AllowedOrigins  []string
	DevelopmentAuth bool
	IdentitySecret  string
}

func ConfigFromEnvironment() Config {
	origins := strings.Split(envOr("WEB_ORIGIN", "http://localhost:3000"), ",")
	for index := range origins {
		origins[index] = strings.TrimSpace(origins[index])
	}
	return Config{
		AllowedOrigins:  origins,
		DevelopmentAuth: os.Getenv("AUTH_ENABLE_DEV_LOGIN") == "true",
		IdentitySecret:  envOr("DEV_IDENTITY_SECRET", "word-shuffle-local-development-only"),
	}
}

type Server struct {
	db     *pgxpool.Pool
	config Config
}

func New(db *pgxpool.Pool, config Config) http.Handler {
	server := &Server{db: db, config: config}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", server.health)
	mux.HandleFunc("GET /posted-boards", server.discoverBoards)
	mux.HandleFunc("GET /posted-boards/leaderboard/all-time", server.allTimeLeaderboard)
	mux.HandleFunc("GET /leaderboards/{period}", server.periodLeaderboard)
	mux.HandleFunc("POST /posted-boards", server.postBoard)
	mux.HandleFunc("GET /posted-boards/{boardId}", server.getBoard)
	mux.HandleFunc("GET /posted-boards/{boardId}/leaderboard", server.boardLeaderboard)
	mux.HandleFunc("POST /posted-boards/{boardId}/runs", server.postRun)
	mux.HandleFunc("POST /game-attempts", server.createGameAttempt)
	mux.HandleFunc("DELETE /game-attempts/{attemptId}", server.invalidateGameAttempt)
	mux.HandleFunc("GET /social/me", server.me)
	mux.HandleFunc("GET /social/username-options", server.usernameOptions)
	mux.HandleFunc("POST /social/username", server.chooseUsername)
	mux.HandleFunc("GET /social/friends", server.friends)
	mux.HandleFunc("POST /social/friend-requests", server.requestFriend)
	mux.HandleFunc("POST /social/friend-requests/{requestId}/accept", server.acceptFriend)
	mux.HandleFunc("DELETE /social/friends/{friendId}", server.removeFriend)
	mux.HandleFunc("GET /social/leaderboard", server.socialLeaderboard)
	mux.HandleFunc("GET /social/shared-boards", server.sharedBoards)
	mux.HandleFunc("POST /social/boards/{boardId}/share", server.shareBoard)
	mux.HandleFunc("POST "+auth.ExchangeProviderAssertionPath, server.exchangeProviderAssertion)
	mux.HandleFunc("POST "+auth.RefreshSessionPath, server.refreshSession)
	mux.HandleFunc("POST "+auth.RevokeSessionPath, server.revokeSession)
	mux.HandleFunc("GET /v1/matches", server.listPlatformMatches)
	mux.HandleFunc("POST /v1/matches", server.createPlatformMatch)
	mux.HandleFunc("GET /v1/matches/{matchId}", server.getPlatformMatch)
	mux.HandleFunc("POST /v1/matches/{matchId}/invitation", server.decidePlatformInvitation)
	mux.HandleFunc("POST /v1/matches/{matchId}/turns", server.submitPlatformTurn)
	mux.HandleFunc("GET /v1/careers", server.listPlatformCareers)
	mux.HandleFunc("GET /v1/friends", server.listPlatformFriends)
	mux.HandleFunc("GET /v1/friend-invitations", server.listPlatformFriendInvitations)
	mux.HandleFunc("POST /v1/friend-invitations", server.createPlatformFriendInvitation)
	mux.HandleFunc("POST /v1/friend-invitations/{invitationId}", server.decidePlatformFriendInvitation)
	return server.recoverPanic(server.cors(mux))
}

type apiError struct {
	Status  int
	Message string
}

func (err *apiError) Error() string { return err.Message }

type player struct {
	ID         string
	Alias      string
	FriendCode string
}

var developmentKeyPattern = regexp.MustCompile(`^[0-9a-fA-F-]{36}$`)
var adjectives = [...]string{"Bright", "Clever", "Daring", "Gentle", "Happy", "Quick", "Silver", "Swift"}
var nouns = [...]string{"Badger", "Falcon", "Fox", "Otter", "Owl", "Panda", "Robin", "Tiger"}

func (server *Server) developmentPlayer(ctx context.Context, request *http.Request) (player, error) {
	return server.developmentPlayerForKey(ctx, request.Header.Get("x-development-player-key"))
}

func (server *Server) developmentPlayerForKey(ctx context.Context, key string) (player, error) {
	if !server.config.DevelopmentAuth {
		return player{}, &apiError{Status: http.StatusServiceUnavailable, Message: "Development identity is disabled"}
	}
	if !developmentKeyPattern.MatchString(key) {
		return player{}, &apiError{Status: http.StatusBadRequest, Message: "A valid development player key is required"}
	}
	hash := hmac.New(sha256.New, []byte(server.config.IdentitySecret))
	_, _ = hash.Write([]byte(key))
	digest := hex.EncodeToString(hash.Sum(nil))
	var found player
	err := server.db.QueryRow(ctx, `
		SELECT p."id", p."alias", p."friendCode"
		FROM "PlayerIdentity" i JOIN "Player" p ON p."id" = i."playerId"
		WHERE i."provider" = 'DEVELOPMENT' AND i."subjectDigest" = $1`, digest).
		Scan(&found.ID, &found.Alias, &found.FriendCode)
	if err == nil {
		_, _ = server.db.Exec(ctx, `UPDATE "PlayerIdentity" SET "lastUsedAt" = NOW() WHERE "provider" = 'DEVELOPMENT' AND "subjectDigest" = $1`, digest)
		return found, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return player{}, err
	}

	first, _ := hex.DecodeString(digest[:2])
	second, _ := hex.DecodeString(digest[2:4])
	found = player{
		ID:         newID(),
		Alias:      fmt.Sprintf("%s %s %s", adjectives[int(first[0])%len(adjectives)], nouns[int(second[0])%len(nouns)], strings.ToUpper(digest[4:10])),
		FriendCode: newFriendCode(),
	}
	tx, err := server.db.Begin(ctx)
	if err != nil {
		return player{}, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err = tx.Exec(ctx, `INSERT INTO "Player" ("id", "alias", "friendCode") VALUES ($1, $2, $3)`, found.ID, found.Alias, found.FriendCode); err == nil {
		_, err = tx.Exec(ctx, `INSERT INTO "PlayerIdentity" ("id", "playerId", "provider", "subjectDigest", "lastUsedAt") VALUES ($1, $2, 'DEVELOPMENT', $3, NOW())`, newID(), found.ID, digest)
	}
	if err == nil {
		err = tx.Commit(ctx)
	}
	if err == nil {
		return found, nil
	}
	// A simultaneous first request may have won the identity insert race.
	err = server.db.QueryRow(ctx, `
		SELECT p."id", p."alias", p."friendCode"
		FROM "PlayerIdentity" i JOIN "Player" p ON p."id" = i."playerId"
		WHERE i."provider" = 'DEVELOPMENT' AND i."subjectDigest" = $1`, digest).
		Scan(&found.ID, &found.Alias, &found.FriendCode)
	return found, err
}

func (server *Server) health(response http.ResponseWriter, request *http.Request) {
	if err := server.db.Ping(request.Context()); err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, http.StatusOK, map[string]any{"ok": true, "status": "ok"})
}

func (server *Server) discoverBoards(response http.ResponseWriter, request *http.Request) {
	difficulty := request.URL.Query().Get("difficulty")
	if !validDifficulty(difficulty) {
		difficulty = ""
	}
	query := strings.TrimSpace(request.URL.Query().Get("q"))
	server.writeJSONRows(response, request, `
		SELECT jsonb_build_object(
			'id', b."id", 'difficulty', b."difficulty", 'createdAt', b."createdAt",
			'publisher', jsonb_build_object('alias', p."alias"),
			'runs', COALESCE((SELECT jsonb_agg(item) FROM (SELECT jsonb_build_object('score', r."score", 'wordCount', r."wordCount") item FROM "PostedRun" r WHERE r."boardId" = b."id" AND r."validationStatus" = 'VERIFIED' ORDER BY r."score" DESC, r."elapsedMs" ASC LIMIT 1) best), '[]'::jsonb),
			'_count', jsonb_build_object('runs', (SELECT COUNT(*) FROM "PostedRun" r WHERE r."boardId" = b."id"))
		)
		FROM "PostedBoard" b JOIN "Player" p ON p."id" = b."publisherId"
		WHERE ($1 = '' OR b."difficulty" = $1) AND ($2 = '' OR b."id" ILIKE '%' || $2 || '%' OR p."alias" ILIKE '%' || $2 || '%')
		ORDER BY b."createdAt" DESC LIMIT 50`, difficulty, query)
}

func (server *Server) allTimeLeaderboard(response http.ResponseWriter, request *http.Request) {
	server.writeJSONRows(response, request, `
		SELECT jsonb_build_object('id', r."id", 'score', r."score", 'wordCount', r."wordCount", 'elapsedMs', r."elapsedMs", 'createdAt', r."createdAt", 'player', jsonb_build_object('alias', p."alias"), 'board', jsonb_build_object('id', b."id", 'difficulty', b."difficulty"))
		FROM "PostedRun" r JOIN "Player" p ON p."id" = r."playerId" JOIN "PostedBoard" b ON b."id" = r."boardId"
		WHERE r."validationStatus" = 'VERIFIED'
		ORDER BY r."score" DESC, r."elapsedMs" ASC, r."createdAt" ASC LIMIT 100`)
}

func (server *Server) periodLeaderboard(response http.ResponseWriter, request *http.Request) {
	period := request.PathValue("period")
	cutoff := "date_trunc('day', NOW())"
	switch period {
	case "daily":
	case "weekly":
		cutoff = "date_trunc('week', NOW())"
	case "monthly":
		cutoff = "date_trunc('month', NOW())"
	default:
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "Leaderboard period must be daily, weekly, or monthly"})
		return
	}
	base := ` FROM "PostedRun" r JOIN "Player" p ON p."id"=r."playerId" JOIN "PostedBoard" b ON b."id"=r."boardId" WHERE r."validationStatus"='VERIFIED' AND r."createdAt" >= ` + cutoff
	rows, err := server.db.Query(request.Context(), `SELECT jsonb_build_object('id',r."id",'score',r."score",'wordCount',r."wordCount",'longestWord',r."longestWord",'player',jsonb_build_object('alias',p."alias"),'board',jsonb_build_object('id',b."id",'difficulty',b."difficulty"))`+base+` ORDER BY r."score" DESC,r."elapsedMs" ASC LIMIT 100`)
	if err != nil {
		server.fail(response, err)
		return
	}
	defer rows.Close()
	scores := make([]json.RawMessage, 0)
	for rows.Next() {
		var raw json.RawMessage
		if err := rows.Scan(&raw); err != nil {
			server.fail(response, err)
			return
		}
		scores = append(scores, raw)
	}
	longRows, err := server.db.Query(request.Context(), `SELECT jsonb_build_object('id',r."id",'longestWord',r."longestWord",'player',jsonb_build_object('alias',p."alias"),'board',jsonb_build_object('id',b."id",'difficulty',b."difficulty"))`+base+` AND r."longestWord" <> '' ORDER BY length(r."longestWord") DESC,r."createdAt" ASC LIMIT 25`)
	if err != nil {
		server.fail(response, err)
		return
	}
	defer longRows.Close()
	longest := make([]json.RawMessage, 0)
	for longRows.Next() {
		var raw json.RawMessage
		if err := longRows.Scan(&raw); err != nil {
			server.fail(response, err)
			return
		}
		longest = append(longest, raw)
	}
	writeJSON(response, http.StatusOK, map[string]any{"period": period, "scores": scores, "longestWords": longest})
}

func (server *Server) getBoard(response http.ResponseWriter, request *http.Request) {
	var raw []byte
	err := server.db.QueryRow(request.Context(), `
		SELECT jsonb_build_object('id', b."id", 'initialBoard', b."initialBoard", 'lightningStages', b."lightningStages", 'waterfallSchedule', b."waterfallSchedule", 'difficulty', b."difficulty", 'rulesVersion', b."rulesVersion", 'dictionaryVersion', b."dictionaryVersion", 'createdAt', b."createdAt", 'publisher', jsonb_build_object('alias', p."alias"), 'playerAlias', p."alias")
		FROM "PostedBoard" b JOIN "Player" p ON p."id" = b."publisherId" WHERE b."id" = $1`, request.PathValue("boardId")).Scan(&raw)
	if errors.Is(err, pgx.ErrNoRows) {
		server.fail(response, &apiError{Status: http.StatusNotFound, Message: "Posted board not found"})
		return
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	writeRawJSON(response, http.StatusOK, raw)
}

func (server *Server) boardLeaderboard(response http.ResponseWriter, request *http.Request) {
	boardID := request.PathValue("boardId")
	var exists bool
	if err := server.db.QueryRow(request.Context(), `SELECT EXISTS(SELECT 1 FROM "PostedBoard" WHERE "id" = $1)`, boardID).Scan(&exists); err != nil {
		server.fail(response, err)
		return
	}
	if !exists {
		server.fail(response, &apiError{Status: http.StatusNotFound, Message: "Posted board not found"})
		return
	}
	server.writeJSONRows(response, request, `
		SELECT jsonb_build_object('id', r."id", 'score', r."score", 'wordCount', r."wordCount", 'elapsedMs', r."elapsedMs", 'playerAlias', p."alias")
		FROM "PostedRun" r JOIN "Player" p ON p."id" = r."playerId"
		WHERE r."boardId" = $1 AND r."validationStatus" = 'VERIFIED'
		ORDER BY r."score" DESC, r."elapsedMs" ASC, r."createdAt" ASC LIMIT 25`, boardID)
}

type replayRequest struct {
	AttemptID      string                `json:"attemptId"`
	Moves          *[]game.Move          `json:"moves"`
	LightningMoves *[]game.LightningMove `json:"lightningMoves"`
	WaterfallMoves *[]game.Move          `json:"waterfallMoves"`
	ElapsedMS      *int                  `json:"elapsedMs"`
}

const casualPostLimitMS = 10 * 60 * 1000

func casualPostingExpired(rulesVersion string, elapsedMS int) bool {
	return strings.HasPrefix(rulesVersion, "casual-") && elapsedMS > casualPostLimitMS
}

type postBoardRequest struct {
	AttemptID         string                `json:"attemptId"`
	InitialBoard      game.Board            `json:"initialBoard"`
	Difficulty        string                `json:"difficulty"`
	RulesVersion      string                `json:"rulesVersion"`
	DictionaryVersion string                `json:"dictionaryVersion"`
	Moves             *[]game.Move          `json:"moves"`
	LightningStages   []game.LightningStage `json:"lightningStages"`
	LightningMoves    *[]game.LightningMove `json:"lightningMoves"`
	WaterfallSchedule []game.WaterfallBatch `json:"waterfallSchedule"`
	WaterfallMoves    *[]game.Move          `json:"waterfallMoves"`
	ElapsedMS         *int                  `json:"elapsedMs"`
}

type gameAttemptRequest struct {
	Difficulty        string                `json:"difficulty"`
	InitialBoard      game.Board            `json:"initialBoard"`
	LightningStages   []game.LightningStage `json:"lightningStages"`
	WaterfallSchedule []game.WaterfallBatch `json:"waterfallSchedule"`
	PostedBoardID     string                `json:"postedBoardId"`
}

func attemptFingerprint(difficulty string, board game.Board, stages []game.LightningStage, waterfall []game.WaterfallBatch, postedBoardID string) (string, error) {
	var payload any
	if postedBoardID != "" {
		payload = struct {
			Board string `json:"postedBoardId"`
		}{postedBoardID}
	} else if difficulty == "lightning" {
		payload = stages
	} else if difficulty == "waterfall" {
		payload = waterfall
	} else {
		payload = board
	}
	raw, err := json.Marshal(struct {
		Difficulty string `json:"difficulty"`
		Payload    any    `json:"payload"`
	}{difficulty, payload})
	if err != nil {
		return "", err
	}
	digest := sha256.Sum256(raw)
	return hex.EncodeToString(digest[:]), nil
}

func (server *Server) createGameAttempt(response http.ResponseWriter, request *http.Request) {
	var body gameAttemptRequest
	if err := decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	if body.PostedBoardID != "" {
		if err = server.db.QueryRow(request.Context(), `SELECT "difficulty" FROM "PostedBoard" WHERE "id"=$1`, body.PostedBoardID).Scan(&body.Difficulty); err != nil {
			server.fail(response, &apiError{Status: 404, Message: "Posted board not found"})
			return
		}
		if server.hasPostedAttempt(request.Context(), body.PostedBoardID, current.ID) {
			server.fail(response, &apiError{Status: http.StatusConflict, Message: "This board has already been attempted"})
			return
		}
	} else if body.Difficulty == "lightning" {
		if _, err = game.ValidateLightning(body.LightningStages, nil, 0); err != nil {
			server.fail(response, &apiError{Status: 400, Message: err.Error()})
			return
		}
	} else if body.Difficulty == "waterfall" {
		if _, err = game.ValidateWaterfall(body.WaterfallSchedule, nil, 0); err != nil {
			server.fail(response, &apiError{Status: 400, Message: err.Error()})
			return
		}
	} else if !validBoardConfiguration(body.Difficulty, body.InitialBoard) {
		server.fail(response, &apiError{Status: 400, Message: "Board does not match its difficulty"})
		return
	}
	fingerprint, err := attemptFingerprint(body.Difficulty, body.InitialBoard, body.LightningStages, body.WaterfallSchedule, body.PostedBoardID)
	if err != nil {
		server.fail(response, err)
		return
	}
	id := newID()
	_, err = server.db.Exec(request.Context(), `INSERT INTO "GameAttempt" ("id","playerId","fingerprint","postedBoardId") VALUES ($1,$2,$3,NULLIF($4,''))`, id, current.ID, fingerprint, body.PostedBoardID)
	if err != nil {
		server.fail(response, &apiError{Status: http.StatusConflict, Message: "This board has already been attempted"})
		return
	}
	writeJSON(response, http.StatusCreated, map[string]any{"id": id})
}

func (server *Server) invalidateGameAttempt(response http.ResponseWriter, request *http.Request) {
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	_, err = server.db.Exec(request.Context(), `UPDATE "GameAttempt" SET "consumedAt"=COALESCE("consumedAt", NOW()) WHERE "id"=$1 AND "playerId"=$2`, request.PathValue("attemptId"), current.ID)
	if err != nil {
		server.fail(response, err)
		return
	}
	response.WriteHeader(http.StatusNoContent)
}

func validBoardConfiguration(difficulty string, board game.Board) bool {
	configuration, ok := boardConfiguration[difficulty]
	if !ok || !game.ValidBoard(board) || len(board) != configuration.rows || len(board[0]) != configuration.cols {
		return false
	}
	letters, vowels, eCount := 0, 0, 0
	for _, row := range board {
		for _, cell := range row {
			if cell != nil {
				letters++
				if strings.Contains("AEIOU", *cell) {
					vowels++
				}
				if *cell == "E" {
					eCount++
				}
			}
		}
	}
	return letters == configuration.letters && (configuration.vowels == 0 || (vowels == configuration.vowels && eCount == configuration.eCount))
}

func (server *Server) claimAttempt(ctx context.Context, attemptID, playerID, difficulty string, board game.Board, stages []game.LightningStage, waterfall []game.WaterfallBatch, postedBoardID string) bool {
	if attemptID == "" {
		return false
	}
	fingerprint, err := attemptFingerprint(difficulty, board, stages, waterfall, postedBoardID)
	if err != nil {
		return false
	}
	command, err := server.db.Exec(ctx, `UPDATE "GameAttempt" SET "consumedAt"=NOW() WHERE "id"=$1 AND "playerId"=$2 AND "fingerprint"=$3 AND "consumedAt" IS NULL`, attemptID, playerID, fingerprint)
	return err == nil && command.RowsAffected() == 1
}

var boardConfiguration = map[string]struct{ rows, cols, letters, vowels, eCount int }{
	"easy":   {11, 7, 30, 0, 0},
	"medium": {11, 7, 40, 0, 0},
	"hard":   {11, 7, 50, 0, 0},
	"kids":   {5, 5, 12, 6, 2},
}

func (server *Server) postBoard(response http.ResponseWriter, request *http.Request) {
	var body postBoardRequest
	if err := decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	if body.ElapsedMS != nil && casualPostingExpired(body.RulesVersion, *body.ElapsedMS) {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "Casual games lasting more than 10 minutes cannot be posted"})
		return
	}
	if body.Difficulty == "lightning" {
		server.postLightningBoard(response, request, body)
		return
	}
	if body.Difficulty == "waterfall" {
		server.postWaterfallBoard(response, request, body)
		return
	}
	configuration, ok := boardConfiguration[body.Difficulty]
	if !ok {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "difficulty is invalid"})
		return
	}
	if !game.ValidBoard(body.InitialBoard) {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "initialBoard must be a supported board shape"})
		return
	}
	if len(body.InitialBoard) != configuration.rows || len(body.InitialBoard[0]) != configuration.cols {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "initialBoard dimensions do not match difficulty"})
		return
	}
	letters, vowels, eCount := 0, 0, 0
	for _, row := range body.InitialBoard {
		for _, cell := range row {
			if cell == nil {
				continue
			}
			letters++
			if strings.Contains("AEIOU", *cell) {
				vowels++
			}
			if *cell == "E" {
				eCount++
			}
		}
	}
	if letters != configuration.letters {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "initialBoard letter count does not match difficulty"})
		return
	}
	if configuration.vowels > 0 && (vowels != configuration.vowels || eCount != configuration.eCount) {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "initialBoard letter distribution does not match difficulty"})
		return
	}
	if body.Moves == nil {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "moves must be a valid recorded move list"})
		return
	}
	if body.ElapsedMS == nil {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "elapsedMs must be a non-negative integer"})
		return
	}
	result, err := game.Validate(body.InitialBoard, *body.Moves, *body.ElapsedMS)
	if err != nil {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: err.Error()})
		return
	}
	currentPlayer, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	if !server.claimAttempt(request.Context(), body.AttemptID, currentPlayer.ID, body.Difficulty, body.InitialBoard, nil, nil, "") {
		server.fail(response, &apiError{Status: http.StatusConflict, Message: "A valid unused first-attempt reservation is required"})
		return
	}
	boardJSON, _ := json.Marshal(body.InitialBoard)
	movesJSON, _ := json.Marshal(*body.Moves)
	boardID, runID := newID(), newID()
	rulesVersion := defaultString(body.RulesVersion, "2")
	dictionaryVersion := defaultString(body.DictionaryVersion, "scowl50-wordnet30-v1")
	tx, err := server.db.Begin(request.Context())
	if err == nil {
		_, err = tx.Exec(request.Context(), `INSERT INTO "PostedBoard" ("id", "publisherId", "initialBoard", "difficulty", "rulesVersion", "dictionaryVersion") VALUES ($1, $2, $3, $4, $5, $6)`, boardID, currentPlayer.ID, boardJSON, body.Difficulty, rulesVersion, dictionaryVersion)
	}
	if err == nil {
		_, err = tx.Exec(request.Context(), `INSERT INTO "PostedRun" ("id", "boardId", "playerId", "score", "wordCount", "elapsedMs", "moves", "longestWord", "boardCompleted", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())`, runID, boardID, currentPlayer.ID, result.Score, result.WordCount, *body.ElapsedMS, movesJSON, result.LongestWord, result.BoardCompleted)
	}
	if err == nil {
		err = tx.Commit(request.Context())
	} else if tx != nil {
		_ = tx.Rollback(request.Context())
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, http.StatusCreated, map[string]any{"id": boardID, "playerAlias": currentPlayer.Alias, "score": result.Score, "wordCount": result.WordCount})
}

func (server *Server) postLightningBoard(response http.ResponseWriter, request *http.Request, body postBoardRequest) {
	if body.LightningMoves == nil || body.ElapsedMS == nil {
		server.fail(response, &apiError{Status: 400, Message: "lightningMoves and elapsedMs are required"})
		return
	}
	result, err := game.ValidateLightning(body.LightningStages, *body.LightningMoves, *body.ElapsedMS)
	if err != nil {
		server.fail(response, &apiError{Status: 400, Message: err.Error()})
		return
	}
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	if !server.claimAttempt(request.Context(), body.AttemptID, current.ID, "lightning", nil, body.LightningStages, nil, "") {
		server.fail(response, &apiError{Status: http.StatusConflict, Message: "A valid unused first-attempt reservation is required"})
		return
	}
	stagesJSON, _ := json.Marshal(body.LightningStages)
	movesJSON, _ := json.Marshal(*body.LightningMoves)
	boardJSON, _ := json.Marshal(body.LightningStages[0].InitialBoard)
	boardID, runID := newID(), newID()
	tx, err := server.db.Begin(request.Context())
	if err == nil {
		_, err = tx.Exec(request.Context(), `INSERT INTO "PostedBoard" ("id", "publisherId", "initialBoard", "lightningStages", "difficulty", "rulesVersion", "dictionaryVersion") VALUES ($1,$2,$3,$4,'lightning',$5,$6)`, boardID, current.ID, boardJSON, stagesJSON, defaultString(body.RulesVersion, "lightning-1"), defaultString(body.DictionaryVersion, "scowl50-wordnet30-v1"))
	}
	if err == nil {
		_, err = tx.Exec(request.Context(), `INSERT INTO "PostedRun" ("id","boardId","playerId","score","wordCount","elapsedMs","moves","longestWord","boardCompleted","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())`, runID, boardID, current.ID, result.Score, result.WordCount, *body.ElapsedMS, movesJSON, result.LongestWord, result.BoardCompleted)
	}
	if err == nil {
		err = tx.Commit(request.Context())
	} else if tx != nil {
		_ = tx.Rollback(request.Context())
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, 201, map[string]any{"id": boardID, "playerAlias": current.Alias, "score": result.Score, "wordCount": result.WordCount})
}

func (server *Server) postWaterfallBoard(response http.ResponseWriter, request *http.Request, body postBoardRequest) {
	if body.WaterfallMoves == nil || body.ElapsedMS == nil {
		server.fail(response, &apiError{Status: 400, Message: "waterfallMoves and elapsedMs are required"})
		return
	}
	result, err := game.ValidateWaterfall(body.WaterfallSchedule, *body.WaterfallMoves, *body.ElapsedMS)
	if err != nil {
		server.fail(response, &apiError{Status: 400, Message: err.Error()})
		return
	}
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	if !server.claimAttempt(request.Context(), body.AttemptID, current.ID, "waterfall", nil, nil, body.WaterfallSchedule, "") {
		server.fail(response, &apiError{Status: http.StatusConflict, Message: "A valid unused first-attempt reservation is required"})
		return
	}
	empty := make(game.Board, 11)
	for row := range empty {
		empty[row] = make([]game.Cell, 7)
	}
	boardJSON, _ := json.Marshal(empty)
	scheduleJSON, _ := json.Marshal(body.WaterfallSchedule)
	movesJSON, _ := json.Marshal(*body.WaterfallMoves)
	boardID, runID := newID(), newID()
	tx, err := server.db.Begin(request.Context())
	if err == nil {
		_, err = tx.Exec(request.Context(), `INSERT INTO "PostedBoard" ("id","publisherId","initialBoard","waterfallSchedule","difficulty","rulesVersion","dictionaryVersion") VALUES ($1,$2,$3,$4,'waterfall',$5,$6)`, boardID, current.ID, boardJSON, scheduleJSON, defaultString(body.RulesVersion, "waterfall-1"), defaultString(body.DictionaryVersion, "scowl50-wordnet30-v1"))
	}
	if err == nil {
		_, err = tx.Exec(request.Context(), `INSERT INTO "PostedRun" ("id","boardId","playerId","score","wordCount","elapsedMs","moves","longestWord","boardCompleted","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())`, runID, boardID, current.ID, result.Score, result.WordCount, *body.ElapsedMS, movesJSON, result.LongestWord, result.BoardCompleted)
	}
	if err == nil {
		err = tx.Commit(request.Context())
	} else if tx != nil {
		_ = tx.Rollback(request.Context())
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, 201, map[string]any{"id": boardID, "playerAlias": current.Alias, "score": result.Score, "wordCount": result.WordCount})
}

func (server *Server) postWaterfallRun(response http.ResponseWriter, request *http.Request, boardID string, scheduleJSON []byte, body replayRequest) {
	if body.WaterfallMoves == nil || body.ElapsedMS == nil {
		server.fail(response, &apiError{Status: 400, Message: "waterfallMoves and elapsedMs are required"})
		return
	}
	var schedule []game.WaterfallBatch
	if json.Unmarshal(scheduleJSON, &schedule) != nil {
		server.fail(response, &apiError{Status: 404, Message: "Waterfall challenge not found"})
		return
	}
	result, err := game.ValidateWaterfall(schedule, *body.WaterfallMoves, *body.ElapsedMS)
	if err != nil {
		server.fail(response, &apiError{Status: 400, Message: err.Error()})
		return
	}
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	if server.hasPostedAttempt(request.Context(), boardID, current.ID) {
		server.fail(response, &apiError{Status: http.StatusConflict, Message: "Only the first attempt at a posted board can be submitted"})
		return
	}
	if !server.claimAttempt(request.Context(), body.AttemptID, current.ID, "waterfall", nil, nil, nil, boardID) {
		server.fail(response, &apiError{Status: http.StatusConflict, Message: "A valid unused first-attempt reservation is required"})
		return
	}
	movesJSON, _ := json.Marshal(*body.WaterfallMoves)
	err = server.db.QueryRow(request.Context(), `INSERT INTO "PostedRun" ("id","boardId","playerId","score","wordCount","elapsedMs","moves","longestWord","boardCompleted","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW()) RETURNING "score"`, newID(), boardID, current.ID, result.Score, result.WordCount, *body.ElapsedMS, movesJSON, result.LongestWord, result.BoardCompleted).Scan(&result.Score)
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, 201, map[string]any{"id": boardID, "playerAlias": current.Alias, "score": result.Score, "wordCount": result.WordCount})
}

func (server *Server) postLightningRun(response http.ResponseWriter, request *http.Request, boardID string, stagesJSON []byte, body replayRequest) {
	if body.LightningMoves == nil {
		server.fail(response, &apiError{Status: 400, Message: "lightningMoves are required"})
		return
	}
	var stages []game.LightningStage
	if json.Unmarshal(stagesJSON, &stages) != nil {
		server.fail(response, &apiError{Status: 404, Message: "Lightning challenge not found"})
		return
	}
	result, err := game.ValidateLightning(stages, *body.LightningMoves, *body.ElapsedMS)
	if err != nil {
		server.fail(response, &apiError{Status: 400, Message: err.Error()})
		return
	}
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	if server.hasPostedAttempt(request.Context(), boardID, current.ID) {
		server.fail(response, &apiError{Status: http.StatusConflict, Message: "Only the first attempt at a posted board can be submitted"})
		return
	}
	if !server.claimAttempt(request.Context(), body.AttemptID, current.ID, "lightning", nil, nil, nil, boardID) {
		server.fail(response, &apiError{Status: http.StatusConflict, Message: "A valid unused first-attempt reservation is required"})
		return
	}
	movesJSON, _ := json.Marshal(*body.LightningMoves)
	var score, count int
	err = server.db.QueryRow(request.Context(), `INSERT INTO "PostedRun" ("id","boardId","playerId","score","wordCount","elapsedMs","moves","longestWord","boardCompleted","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW()) RETURNING "score","wordCount"`, newID(), boardID, current.ID, result.Score, result.WordCount, *body.ElapsedMS, movesJSON, result.LongestWord, result.BoardCompleted).Scan(&score, &count)
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, 201, map[string]any{"id": boardID, "playerAlias": current.Alias, "score": score, "wordCount": count})
}

func (server *Server) postRun(response http.ResponseWriter, request *http.Request) {
	var body replayRequest
	if err := decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	if body.ElapsedMS == nil {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "elapsedMs must be a non-negative integer"})
		return
	}
	boardID := request.PathValue("boardId")
	var boardJSON, stagesJSON, waterfallJSON []byte
	var difficulty, rulesVersion string
	if err := server.db.QueryRow(request.Context(), `SELECT "initialBoard", COALESCE("lightningStages", 'null'::jsonb), COALESCE("waterfallSchedule", 'null'::jsonb), "difficulty", "rulesVersion" FROM "PostedBoard" WHERE "id" = $1`, boardID).Scan(&boardJSON, &stagesJSON, &waterfallJSON, &difficulty, &rulesVersion); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			err = &apiError{Status: http.StatusNotFound, Message: "Posted board not found"}
		}
		server.fail(response, err)
		return
	}
	if casualPostingExpired(rulesVersion, *body.ElapsedMS) {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "Casual games lasting more than 10 minutes cannot be posted"})
		return
	}
	if difficulty == "lightning" {
		server.postLightningRun(response, request, boardID, stagesJSON, body)
		return
	}
	if difficulty == "waterfall" {
		server.postWaterfallRun(response, request, boardID, waterfallJSON, body)
		return
	}
	if body.Moves == nil {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "moves must be a valid recorded move list"})
		return
	}
	var board game.Board
	if json.Unmarshal(boardJSON, &board) != nil || !game.ValidBoard(board) {
		server.fail(response, &apiError{Status: http.StatusNotFound, Message: "Posted board not found"})
		return
	}
	result, err := game.Validate(board, *body.Moves, *body.ElapsedMS)
	if err != nil {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: err.Error()})
		return
	}
	currentPlayer, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	if server.hasPostedAttempt(request.Context(), boardID, currentPlayer.ID) {
		server.fail(response, &apiError{Status: http.StatusConflict, Message: "Only the first attempt at a posted board can be submitted"})
		return
	}
	if !server.claimAttempt(request.Context(), body.AttemptID, currentPlayer.ID, difficulty, nil, nil, nil, boardID) {
		server.fail(response, &apiError{Status: http.StatusConflict, Message: "A valid unused first-attempt reservation is required"})
		return
	}
	movesJSON, _ := json.Marshal(*body.Moves)
	var score, wordCount int
	err = server.db.QueryRow(request.Context(), `
		INSERT INTO "PostedRun" ("id", "boardId", "playerId", "score", "wordCount", "elapsedMs", "moves", "longestWord", "boardCompleted", "updatedAt")
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
		RETURNING "score", "wordCount"`, newID(), boardID, currentPlayer.ID, result.Score, result.WordCount, *body.ElapsedMS, movesJSON, result.LongestWord, result.BoardCompleted).Scan(&score, &wordCount)
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, http.StatusCreated, map[string]any{"id": boardID, "playerAlias": currentPlayer.Alias, "score": score, "wordCount": wordCount})
}

func (server *Server) hasPostedAttempt(ctx context.Context, boardID, playerID string) bool {
	var exists bool
	return server.db.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM "PostedRun" WHERE "boardId" = $1 AND "playerId" = $2)`, boardID, playerID).Scan(&exists) == nil && exists
}

func (server *Server) me(response http.ResponseWriter, request *http.Request) {
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, http.StatusOK, map[string]any{"id": current.ID, "alias": current.Alias, "friendCode": current.FriendCode})
}

func (server *Server) usernameOptions(response http.ResponseWriter, request *http.Request) {
	if _, err := server.developmentPlayer(request.Context(), request); err != nil {
		server.fail(response, err)
		return
	}
	suffix, err := randomUsernameSuffix()
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, http.StatusOK, map[string]any{
		"colors": usernameColors, "animals": usernameAnimals, "plants": usernamePlants, "suffix": suffix,
	})
}

func (server *Server) chooseUsername(response http.ResponseWriter, request *http.Request) {
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	var body struct {
		Username string `json:"username"`
	}
	if err = decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	username, valid := canonicalUsername(body.Username)
	if !valid {
		server.fail(response, &apiError{Status: http.StatusBadRequest, Message: "Choose a generated color, animal, and plant username"})
		return
	}
	var available bool
	if err = server.db.QueryRow(request.Context(), `SELECT NOT EXISTS(SELECT 1 FROM "Player" WHERE LOWER("alias")=LOWER($1) AND "id"<>$2)`, username, current.ID).Scan(&available); err != nil {
		server.fail(response, err)
		return
	}
	if !available {
		server.fail(response, &apiError{Status: http.StatusConflict, Message: "That username was just selected. Generate five new choices."})
		return
	}
	if _, err = server.db.Exec(request.Context(), `UPDATE "Player" SET "alias"=$1 WHERE "id"=$2`, username, current.ID); err != nil {
		server.fail(response, &apiError{Status: http.StatusConflict, Message: "That username is no longer available"})
		return
	}
	writeJSON(response, http.StatusOK, map[string]any{"alias": username})
}

func (server *Server) friendIDs(ctx context.Context, playerID string) ([]string, error) {
	rows, err := server.db.Query(ctx, `SELECT CASE WHEN "requesterId" = $1 THEN "recipientId" ELSE "requesterId" END FROM "Friendship" WHERE "status" = 'ACCEPTED' AND ("requesterId" = $1 OR "recipientId" = $1)`, playerID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

func (server *Server) friends(response http.ResponseWriter, request *http.Request) {
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	rows, err := server.db.Query(request.Context(), `
		SELECT f."id", f."requesterId", f."recipientId", f."status", requester."id", requester."alias", recipient."id", recipient."alias"
		FROM "Friendship" f JOIN "Player" requester ON requester."id" = f."requesterId" JOIN "Player" recipient ON recipient."id" = f."recipientId"
		WHERE f."requesterId" = $1 OR f."recipientId" = $1 ORDER BY f."createdAt" DESC`, current.ID)
	if err != nil {
		server.fail(response, err)
		return
	}
	defer rows.Close()
	friends, incoming, outgoing := []any{}, []any{}, []any{}
	for rows.Next() {
		var id, requesterID, recipientID, status, reqID, reqAlias, recID, recAlias string
		if err := rows.Scan(&id, &requesterID, &recipientID, &status, &reqID, &reqAlias, &recID, &recAlias); err != nil {
			server.fail(response, err)
			return
		}
		otherID, otherAlias := recID, recAlias
		if requesterID != current.ID {
			otherID, otherAlias = reqID, reqAlias
		}
		person := map[string]any{"id": otherID, "alias": otherAlias}
		if status == "ACCEPTED" {
			var postedGames, bestScore, averageScore, totalWords int
			var averageWords float64
			err = server.db.QueryRow(request.Context(), `SELECT COUNT(*), COALESCE(MAX(r."score"), 0), COALESCE(ROUND(AVG(r."score")), 0)::int, COALESCE(SUM(r."wordCount"), 0)::int, COALESCE(ROUND(AVG(r."wordCount")::numeric, 1), 0)::float8 FROM "PostedRun" r JOIN "PostedBoard" b ON b."id" = r."boardId" WHERE r."playerId" = $1 AND r."validationStatus" = 'VERIFIED' AND b."difficulty" <> 'kids'`, otherID).Scan(&postedGames, &bestScore, &averageScore, &totalWords, &averageWords)
			if err != nil {
				server.fail(response, err)
				return
			}
			person["accomplishments"] = map[string]any{"postedGames": postedGames, "bestScore": bestScore, "averageScore": averageScore, "totalWords": totalWords, "averageWords": averageWords}
			friends = append(friends, person)
		} else if recipientID == current.ID {
			incoming = append(incoming, map[string]any{"id": id, "player": map[string]any{"id": reqID, "alias": reqAlias}})
		} else {
			outgoing = append(outgoing, map[string]any{"id": id, "player": map[string]any{"id": recID, "alias": recAlias}})
		}
	}
	writeJSON(response, http.StatusOK, map[string]any{"friends": friends, "incoming": incoming, "outgoing": outgoing})
}

func (server *Server) requestFriend(response http.ResponseWriter, request *http.Request) {
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	var body struct {
		FriendCode string `json:"friendCode"`
	}
	if err := decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	body.FriendCode = strings.TrimSpace(body.FriendCode)
	if body.FriendCode == "" {
		server.fail(response, &apiError{Status: 400, Message: "Friend code is required"})
		return
	}
	var recipient player
	if err := server.db.QueryRow(request.Context(), `SELECT "id", "alias", "friendCode" FROM "Player" WHERE "friendCode" = $1`, body.FriendCode).Scan(&recipient.ID, &recipient.Alias, &recipient.FriendCode); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			err = &apiError{Status: 404, Message: "No player has that friend code"}
		}
		server.fail(response, err)
		return
	}
	if recipient.ID == current.ID {
		server.fail(response, &apiError{Status: 400, Message: "You cannot add yourself"})
		return
	}
	var id, status string
	err = server.db.QueryRow(request.Context(), `SELECT "id", "status" FROM "Friendship" WHERE ("requesterId" = $1 AND "recipientId" = $2) OR ("requesterId" = $2 AND "recipientId" = $1) LIMIT 1`, current.ID, recipient.ID).Scan(&id, &status)
	if errors.Is(err, pgx.ErrNoRows) {
		id, status = newID(), "PENDING"
		_, err = server.db.Exec(request.Context(), `INSERT INTO "Friendship" ("id", "requesterId", "recipientId", "updatedAt") VALUES ($1, $2, $3, NOW())`, id, current.ID, recipient.ID)
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, http.StatusCreated, map[string]any{"id": id, "status": status, "alias": recipient.Alias})
}

func (server *Server) acceptFriend(response http.ResponseWriter, request *http.Request) {
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	requestID := request.PathValue("requestId")
	var recipientID string
	if err := server.db.QueryRow(request.Context(), `SELECT "recipientId" FROM "Friendship" WHERE "id" = $1`, requestID).Scan(&recipientID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			err = &apiError{Status: 404, Message: "Friend request not found"}
		}
		server.fail(response, err)
		return
	}
	if recipientID != current.ID {
		server.fail(response, &apiError{Status: 403, Message: "Only the recipient can accept this request"})
		return
	}
	if _, err := server.db.Exec(request.Context(), `UPDATE "Friendship" SET "status" = 'ACCEPTED', "updatedAt" = NOW() WHERE "id" = $1`, requestID); err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, http.StatusCreated, map[string]any{"id": requestID, "status": "ACCEPTED"})
}

func (server *Server) removeFriend(response http.ResponseWriter, request *http.Request) {
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	command, err := server.db.Exec(request.Context(), `DELETE FROM "Friendship" WHERE ("requesterId" = $1 AND "recipientId" = $2) OR ("requesterId" = $2 AND "recipientId" = $1)`, current.ID, request.PathValue("friendId"))
	if err != nil {
		server.fail(response, err)
		return
	}
	if command.RowsAffected() == 0 {
		server.fail(response, &apiError{Status: 404, Message: "Friendship not found"})
		return
	}
	writeJSON(response, http.StatusOK, map[string]any{"removed": true})
}

func (server *Server) socialLeaderboard(response http.ResponseWriter, request *http.Request) {
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	server.writeJSONRows(response, request, `
		SELECT jsonb_build_object('id', r."id", 'score', r."score", 'wordCount', r."wordCount", 'player', jsonb_build_object('alias', p."alias"), 'board', jsonb_build_object('id', b."id", 'difficulty', b."difficulty"))
		FROM "PostedRun" r JOIN "Player" p ON p."id" = r."playerId" JOIN "PostedBoard" b ON b."id" = r."boardId"
		WHERE r."validationStatus" = 'VERIFIED' AND (r."playerId" = $1 OR r."playerId" IN (SELECT CASE WHEN f."requesterId" = $1 THEN f."recipientId" ELSE f."requesterId" END FROM "Friendship" f WHERE f."status" = 'ACCEPTED' AND (f."requesterId" = $1 OR f."recipientId" = $1)))
		ORDER BY r."score" DESC, r."elapsedMs" ASC LIMIT 100`, current.ID)
}

func (server *Server) sharedBoards(response http.ResponseWriter, request *http.Request) {
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	server.writeJSONRows(response, request, `
		SELECT jsonb_build_object('id', s."id", 'createdAt', s."createdAt", 'sender', jsonb_build_object('alias', p."alias"), 'board', jsonb_build_object('id', b."id", 'difficulty', b."difficulty", 'runs', COALESCE((SELECT jsonb_agg(item) FROM (SELECT jsonb_build_object('score', r."score", 'wordCount', r."wordCount") item FROM "PostedRun" r WHERE r."boardId" = b."id" AND r."validationStatus" = 'VERIFIED' ORDER BY r."score" DESC LIMIT 1) best), '[]'::jsonb)))
		FROM "BoardShare" s JOIN "Player" p ON p."id" = s."senderId" JOIN "PostedBoard" b ON b."id" = s."boardId"
		WHERE s."recipientId" = $1 ORDER BY s."createdAt" DESC LIMIT 50`, current.ID)
}

func (server *Server) shareBoard(response http.ResponseWriter, request *http.Request) {
	current, err := server.developmentPlayer(request.Context(), request)
	if err != nil {
		server.fail(response, err)
		return
	}
	var body struct {
		FriendID string `json:"friendId"`
	}
	if err := decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	if body.FriendID == "" {
		server.fail(response, &apiError{Status: 400, Message: "Friend is required"})
		return
	}
	var isFriend bool
	err = server.db.QueryRow(request.Context(), `SELECT EXISTS(SELECT 1 FROM "Friendship" WHERE "status" = 'ACCEPTED' AND (("requesterId" = $1 AND "recipientId" = $2) OR ("requesterId" = $2 AND "recipientId" = $1)))`, current.ID, body.FriendID).Scan(&isFriend)
	if err != nil {
		server.fail(response, err)
		return
	}
	if !isFriend {
		server.fail(response, &apiError{Status: 403, Message: "Boards can only be shared directly with friends"})
		return
	}
	var boardExists bool
	if err := server.db.QueryRow(request.Context(), `SELECT EXISTS(SELECT 1 FROM "PostedBoard" WHERE "id" = $1)`, request.PathValue("boardId")).Scan(&boardExists); err != nil {
		server.fail(response, err)
		return
	}
	if !boardExists {
		server.fail(response, &apiError{Status: 404, Message: "Posted board not found"})
		return
	}
	_, err = server.db.Exec(request.Context(), `INSERT INTO "BoardShare" ("id", "boardId", "senderId", "recipientId") VALUES ($1, $2, $3, $4) ON CONFLICT ("boardId", "recipientId") DO UPDATE SET "senderId" = EXCLUDED."senderId"`, newID(), request.PathValue("boardId"), current.ID, body.FriendID)
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, http.StatusCreated, map[string]any{"shared": true})
}

func (server *Server) writeJSONRows(response http.ResponseWriter, request *http.Request, query string, arguments ...any) {
	rows, err := server.db.Query(request.Context(), query, arguments...)
	if err != nil {
		server.fail(response, err)
		return
	}
	defer rows.Close()
	result := make([]json.RawMessage, 0)
	for rows.Next() {
		var raw []byte
		if err := rows.Scan(&raw); err != nil {
			server.fail(response, err)
			return
		}
		result = append(result, json.RawMessage(raw))
	}
	if err := rows.Err(); err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, http.StatusOK, result)
}

func (server *Server) fail(response http.ResponseWriter, err error) {
	var apiErr *apiError
	if errors.As(err, &apiErr) {
		writeJSON(response, apiErr.Status, map[string]any{"statusCode": apiErr.Status, "message": apiErr.Message})
		return
	}
	slog.Error("API request failed", "error", err)
	writeJSON(response, http.StatusInternalServerError, map[string]any{"statusCode": 500, "message": "Internal server error"})
}

func (server *Server) cors(next http.Handler) http.Handler {
	allowed := make(map[string]struct{}, len(server.config.AllowedOrigins))
	for _, origin := range server.config.AllowedOrigins {
		allowed[origin] = struct{}{}
	}
	return http.HandlerFunc(func(response http.ResponseWriter, request *http.Request) {
		origin := request.Header.Get("Origin")
		if _, ok := allowed[origin]; ok {
			response.Header().Set("Access-Control-Allow-Origin", origin)
			response.Header().Set("Access-Control-Allow-Credentials", "true")
			response.Header().Set("Vary", "Origin")
			response.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Development-Player-Key, X-Word-Slide-Visitor")
			response.Header().Set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
		}
		if request.Method == http.MethodOptions {
			response.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(response, request)
	})
}

func (server *Server) recoverPanic(next http.Handler) http.Handler {
	return http.HandlerFunc(func(response http.ResponseWriter, request *http.Request) {
		defer func() {
			if recovered := recover(); recovered != nil {
				slog.Error("panic in API request", "panic", recovered)
				writeJSON(response, 500, map[string]any{"statusCode": 500, "message": "Internal server error"})
			}
		}()
		next.ServeHTTP(response, request)
	})
}

func decodeJSON(request *http.Request, destination any) error {
	decoder := json.NewDecoder(io.LimitReader(request.Body, 2<<20))
	if err := decoder.Decode(destination); err != nil {
		return &apiError{Status: http.StatusBadRequest, Message: "Request body must be valid JSON"}
	}
	return nil
}

func writeJSON(response http.ResponseWriter, status int, value any) {
	response.Header().Set("Content-Type", "application/json; charset=utf-8")
	response.WriteHeader(status)
	_ = json.NewEncoder(response).Encode(value)
}

func writeRawJSON(response http.ResponseWriter, status int, value []byte) {
	response.Header().Set("Content-Type", "application/json; charset=utf-8")
	response.WriteHeader(status)
	_, _ = response.Write(append(value, '\n'))
}

func validDifficulty(value string) bool {
	if value == "lightning" || value == "waterfall" {
		return true
	}
	_, ok := boardConfiguration[value]
	return ok
}
func defaultString(value, fallback string) string {
	if value == "" {
		return fallback
	}
	return value
}
func envOr(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func newID() string {
	data := make([]byte, 16)
	if _, err := rand.Read(data); err != nil {
		panic(err)
	}
	data[6] = (data[6] & 0x0f) | 0x40
	data[8] = (data[8] & 0x3f) | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", data[0:4], data[4:6], data[6:8], data[8:10], data[10:16])
}

func newFriendCode() string {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	data := make([]byte, 8)
	if _, err := rand.Read(data); err != nil {
		panic(err)
	}
	code := make([]byte, 9)
	for index := 0; index < 8; index++ {
		if index == 4 {
			code[index] = '-'
		}
		offset := index
		if index >= 4 {
			offset++
		}
		code[offset] = alphabet[int(data[index])%len(alphabet)]
	}
	return string(code)
}
