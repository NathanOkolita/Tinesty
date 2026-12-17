package server

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/auth"
)

type authenticatedPlayer struct {
	player
	SessionID string
}

func opaqueToken() (string, string, error) {
	data := make([]byte, 32)
	if _, err := rand.Read(data); err != nil {
		return "", "", err
	}
	token := base64.RawURLEncoding.EncodeToString(data)
	digest := sha256.Sum256([]byte(token))
	return token, hex.EncodeToString(digest[:]), nil
}

func tokenDigest(token string) string {
	digest := sha256.Sum256([]byte(token))
	return hex.EncodeToString(digest[:])
}

func accountFor(found player) auth.Account {
	return auth.Account{PlayerID: found.ID, DisplayName: found.Alias, AvatarID: "victorian_male_01", AvatarBackground: "violet", FriendCode: found.FriendCode}
}

func (server *Server) issueSession(ctx context.Context, found player, familyID string) (auth.SessionResponse, error) {
	accessToken, accessDigest, err := opaqueToken()
	if err != nil {
		return auth.SessionResponse{}, err
	}
	refreshToken, refreshDigest, err := opaqueToken()
	if err != nil {
		return auth.SessionResponse{}, err
	}
	now := time.Now().UTC()
	accessExpires := now.Add(auth.AccessTokenLifetime)
	refreshExpires := now.Add(auth.RefreshInactivityTimeout)
	if familyID == "" {
		familyID = newID()
	}
	sessionID := newID()
	_, err = server.db.Exec(ctx, `INSERT INTO "platform_auth_sessions" ("id","family_id","player_id","access_token_digest","refresh_token_digest","access_expires_at","refresh_expires_at") VALUES ($1,$2,$3,$4,$5,$6,$7)`, sessionID, familyID, found.ID, accessDigest, refreshDigest, accessExpires, refreshExpires)
	if err != nil {
		return auth.SessionResponse{}, err
	}
	return auth.SessionResponse{SessionID: sessionID, Account: accountFor(found), Tokens: auth.SessionTokens{AccessToken: accessToken, AccessExpiresAt: accessExpires, RefreshToken: refreshToken, RefreshExpiresAt: refreshExpires}}, nil
}

func (server *Server) exchangeProviderAssertion(response http.ResponseWriter, request *http.Request) {
	var body auth.ProviderAssertionRequest
	if err := decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	if strings.TrimSpace(body.Nonce) == "" {
		server.fail(response, &apiError{Status: 400, Message: "A nonce is required"})
		return
	}
	if body.Provider != auth.ProviderDevelopment {
		server.fail(response, &apiError{Status: http.StatusServiceUnavailable, Message: "This identity provider is not configured"})
		return
	}
	found, err := server.developmentPlayerForKey(request.Context(), body.Assertion)
	if err != nil {
		server.fail(response, err)
		return
	}
	session, err := server.issueSession(request.Context(), found, "")
	if err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, http.StatusCreated, session)
}

func (server *Server) refreshSession(response http.ResponseWriter, request *http.Request) {
	var body auth.RefreshSessionRequest
	if err := decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	tx, err := server.db.Begin(request.Context())
	if err != nil {
		server.fail(response, err)
		return
	}
	defer func() { _ = tx.Rollback(request.Context()) }()
	var sessionID, familyID string
	var expires time.Time
	var consumed, revoked *time.Time
	var found player
	err = tx.QueryRow(request.Context(), `SELECT s."id",s."family_id",s."refresh_expires_at",s."refresh_consumed_at",s."revoked_at",p."id",p."alias",p."friendCode" FROM "platform_auth_sessions" s JOIN "Player" p ON p."id"=s."player_id" WHERE s."refresh_token_digest"=$1 FOR UPDATE`, tokenDigest(body.RefreshToken)).Scan(&sessionID, &familyID, &expires, &consumed, &revoked, &found.ID, &found.Alias, &found.FriendCode)
	if errors.Is(err, pgx.ErrNoRows) {
		server.fail(response, &apiError{Status: 401, Message: "Refresh credential is invalid"})
		return
	}
	if err != nil {
		server.fail(response, err)
		return
	}
	if consumed != nil {
		_, _ = tx.Exec(request.Context(), `UPDATE "platform_auth_sessions" SET "revoked_at"=COALESCE("revoked_at",NOW()) WHERE "family_id"=$1`, familyID)
		_ = tx.Commit(request.Context())
		server.fail(response, &apiError{Status: 401, Message: "Refresh credential reuse revoked this session family"})
		return
	}
	if revoked != nil || time.Now().After(expires) {
		server.fail(response, &apiError{Status: 401, Message: "Refresh credential is expired or revoked"})
		return
	}
	if _, err = tx.Exec(request.Context(), `UPDATE "platform_auth_sessions" SET "refresh_consumed_at"=NOW(),"revoked_at"=NOW() WHERE "id"=$1`, sessionID); err != nil {
		server.fail(response, err)
		return
	}
	accessToken, accessDigest, err := opaqueToken()
	if err != nil {
		server.fail(response, err)
		return
	}
	refreshToken, refreshDigest, err := opaqueToken()
	if err != nil {
		server.fail(response, err)
		return
	}
	now := time.Now().UTC()
	accessExpires := now.Add(auth.AccessTokenLifetime)
	refreshExpires := now.Add(auth.RefreshInactivityTimeout)
	nextID := newID()
	_, err = tx.Exec(request.Context(), `INSERT INTO "platform_auth_sessions" ("id","family_id","player_id","access_token_digest","refresh_token_digest","access_expires_at","refresh_expires_at") VALUES ($1,$2,$3,$4,$5,$6,$7)`, nextID, familyID, found.ID, accessDigest, refreshDigest, accessExpires, refreshExpires)
	if err != nil {
		server.fail(response, err)
		return
	}
	if err = tx.Commit(request.Context()); err != nil {
		server.fail(response, err)
		return
	}
	writeJSON(response, http.StatusOK, auth.SessionResponse{SessionID: nextID, Account: accountFor(found), Tokens: auth.SessionTokens{AccessToken: accessToken, AccessExpiresAt: accessExpires, RefreshToken: refreshToken, RefreshExpiresAt: refreshExpires}})
}

func (server *Server) revokeSession(response http.ResponseWriter, request *http.Request) {
	var body auth.RevokeSessionRequest
	if err := decodeJSON(request, &body); err != nil {
		server.fail(response, err)
		return
	}
	result, err := server.db.Exec(request.Context(), `UPDATE "platform_auth_sessions" SET "revoked_at"=COALESCE("revoked_at",NOW()) WHERE "family_id"=(SELECT "family_id" FROM "platform_auth_sessions" WHERE "refresh_token_digest"=$1)`, tokenDigest(body.RefreshToken))
	if err != nil {
		server.fail(response, err)
		return
	}
	if result.RowsAffected() == 0 {
		server.fail(response, &apiError{Status: 401, Message: "Refresh credential is invalid"})
		return
	}
	response.WriteHeader(http.StatusNoContent)
}

func (server *Server) authenticate(request *http.Request) (authenticatedPlayer, error) {
	value := strings.TrimSpace(request.Header.Get("Authorization"))
	if !strings.HasPrefix(value, "Bearer ") {
		return authenticatedPlayer{}, &apiError{Status: 401, Message: "A valid access credential is required"}
	}
	var found authenticatedPlayer
	var expires time.Time
	var revoked *time.Time
	err := server.db.QueryRow(request.Context(), `SELECT p."id",p."alias",p."friendCode",s."id",s."access_expires_at",s."revoked_at" FROM "platform_auth_sessions" s JOIN "Player" p ON p."id"=s."player_id" WHERE s."access_token_digest"=$1`, tokenDigest(strings.TrimSpace(strings.TrimPrefix(value, "Bearer ")))).Scan(&found.ID, &found.Alias, &found.FriendCode, &found.SessionID, &expires, &revoked)
	if errors.Is(err, pgx.ErrNoRows) {
		return authenticatedPlayer{}, &apiError{Status: 401, Message: "Access credential is invalid"}
	}
	if err != nil {
		return authenticatedPlayer{}, err
	}
	if revoked != nil || time.Now().After(expires) {
		return authenticatedPlayer{}, &apiError{Status: 401, Message: "Access credential is expired or revoked"}
	}
	_, _ = server.db.Exec(request.Context(), `UPDATE "platform_auth_sessions" SET "last_used_at"=NOW() WHERE "id"=$1`, found.SessionID)
	return found, nil
}
