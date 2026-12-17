package server

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/auth"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/migrate"
	"github.com/nathanokolita/word-shuffle/apps/api/internal/platform"
)

type integrationClient struct {
	t                        *testing.T
	baseURL, access, refresh string
	account                  auth.Account
}

func (client *integrationClient) request(method, path string, body any) (*http.Response, []byte) {
	client.t.Helper()
	var payload []byte
	if body != nil {
		payload, _ = json.Marshal(body)
	}
	request, err := http.NewRequest(method, client.baseURL+path, bytes.NewReader(payload))
	if err != nil {
		client.t.Fatal(err)
	}
	if body != nil {
		request.Header.Set("Content-Type", "application/json")
	}
	if client.access != "" {
		request.Header.Set("Authorization", "Bearer "+client.access)
	}
	response, err := http.DefaultClient.Do(request)
	if err != nil {
		client.t.Fatal(err)
	}
	defer response.Body.Close()
	var raw bytes.Buffer
	_, _ = raw.ReadFrom(response.Body)
	return response, raw.Bytes()
}

func newIntegrationIdentity(t *testing.T, baseURL, key string) integrationClient {
	t.Helper()
	client := integrationClient{t: t, baseURL: baseURL}
	response, raw := client.request("POST", auth.ExchangeProviderAssertionPath, auth.ProviderAssertionRequest{Provider: auth.ProviderDevelopment, Assertion: key, Nonce: "integration-nonce"})
	if response.StatusCode != 201 {
		t.Fatalf("exchange status %d: %s", response.StatusCode, raw)
	}
	var session auth.SessionResponse
	if err := json.Unmarshal(raw, &session); err != nil {
		t.Fatal(err)
	}
	client.access = session.Tokens.AccessToken
	client.refresh = session.Tokens.RefreshToken
	client.account = session.Account
	return client
}

func TestPlatformAuthMatchRevisionIdempotencyAndPrivacy(t *testing.T) {
	databaseURL := os.Getenv("TEST_DATABASE_URL")
	if databaseURL == "" {
		t.Skip("TEST_DATABASE_URL is not configured")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, databaseURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	if err = migrate.Apply(ctx, pool); err != nil {
		t.Fatal(err)
	}
	if _, err = pool.Exec(ctx, `TRUNCATE TABLE "Player" CASCADE`); err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(New(pool, Config{DevelopmentAuth: true, IdentitySecret: "integration-secret"}))
	defer server.Close()
	first := newIntegrationIdentity(t, server.URL, "11111111-1111-4111-8111-111111111111")
	second := newIntegrationIdentity(t, server.URL, "22222222-2222-4222-8222-222222222222")
	var secondSession auth.SessionResponse
	// Resolve the invited account ID from a harmless refresh; rotation is also part of the contract under test.
	response, raw := second.request("POST", auth.RefreshSessionPath, auth.RefreshSessionRequest{RefreshToken: second.refresh})
	if response.StatusCode != 200 {
		t.Fatalf("refresh status %d: %s", response.StatusCode, raw)
	}
	if err = json.Unmarshal(raw, &secondSession); err != nil {
		t.Fatal(err)
	}
	second.access = secondSession.Tokens.AccessToken
	second.account = secondSession.Account
	rotatedRefresh := secondSession.Tokens.RefreshToken
	create := platform.CreateMatchRequest{GameID: "run-down", RulesVersion: "run-down-online-1", InvitedPlayerIDs: []string{secondSession.Account.PlayerID}, Configuration: json.RawMessage(`{}`), IdempotencyKey: "create-one"}
	response, raw = first.request("POST", platform.MatchesPath, create)
	if response.StatusCode != 201 {
		t.Fatalf("create status %d: %s", response.StatusCode, raw)
	}
	var created platform.MatchDetail
	if err = json.Unmarshal(raw, &created); err != nil {
		t.Fatal(err)
	}
	response, _ = first.request("POST", platform.MatchesPath, create)
	if response.StatusCode != 200 {
		t.Fatalf("idempotent create status %d", response.StatusCode)
	}
	response, raw = second.request("POST", platform.MatchInvitationPath(created.ID), map[string]string{"decision": "accepted"})
	if response.StatusCode != 200 {
		t.Fatalf("accept status %d: %s", response.StatusCode, raw)
	}
	var secondView platform.MatchDetail
	if err = json.Unmarshal(raw, &secondView); err != nil {
		t.Fatal(err)
	}
	stateObject := secondView.State
	var state struct {
		Players []struct {
			PlayerID   string `json:"playerId"`
			SetupCards []struct {
				ID string `json:"id"`
			} `json:"setupCards"`
		} `json:"players"`
	}
	if err = json.Unmarshal(stateObject, &state); err != nil {
		t.Fatal(err)
	}
	var secondTiles []string
	for _, participant := range state.Players {
		if participant.PlayerID == secondSession.Account.PlayerID {
			for _, tile := range participant.SetupCards {
				secondTiles = append(secondTiles, tile.ID)
			}
		} else if len(participant.SetupCards) != 0 {
			t.Fatal("opponent setup cards leaked")
		}
	}
	if len(secondTiles) != 8 {
		t.Fatalf("own setup card count=%d", len(secondTiles))
	}
	response, raw = second.request("POST", platform.MatchTurnPath(created.ID), platform.SubmitTurnRequest{ExpectedRevision: 0, IdempotencyKey: "stale", Command: json.RawMessage(`{"type":"confirm-setup","tileIds":[]}`)})
	if response.StatusCode != 409 {
		t.Fatalf("stale revision status %d: %s", response.StatusCode, raw)
	}
	command, _ := json.Marshal(map[string]any{"type": "confirm-setup", "tileIds": secondTiles[:3]})
	turn := platform.SubmitTurnRequest{ExpectedRevision: 1, IdempotencyKey: "setup-second", Command: command}
	response, raw = second.request("POST", platform.MatchTurnPath(created.ID), turn)
	if response.StatusCode != 200 {
		t.Fatalf("turn status %d: %s", response.StatusCode, raw)
	}
	response, _ = second.request("POST", platform.MatchTurnPath(created.ID), turn)
	if response.StatusCode != 200 {
		t.Fatalf("idempotent turn status %d", response.StatusCode)
	}
	response, raw = first.request("POST", platform.FriendInvitationsPath, platform.FriendInvitationRequest{FriendCode: second.account.FriendCode, IdempotencyKey: "friend-one"})
	if response.StatusCode != 201 {
		t.Fatalf("friend invitation status %d: %s", response.StatusCode, raw)
	}
	var invitation platform.FriendInvitationSummary
	if err = json.Unmarshal(raw, &invitation); err != nil || invitation.Direction != "outgoing" || invitation.Player.PlayerID != second.account.PlayerID {
		t.Fatalf("unexpected outgoing friend invitation: %s", raw)
	}
	response, raw = second.request("GET", platform.FriendInvitationsPath, nil)
	if response.StatusCode != 200 {
		t.Fatalf("friend invitation list status %d: %s", response.StatusCode, raw)
	}
	var pending []platform.FriendInvitationSummary
	if err = json.Unmarshal(raw, &pending); err != nil || len(pending) != 1 || pending[0].Direction != "incoming" {
		t.Fatalf("unexpected pending friend invitations: %s", raw)
	}
	response, raw = second.request("POST", platform.FriendInvitationsPath+"/"+invitation.InvitationID, map[string]string{"decision": "accepted"})
	if response.StatusCode != 204 {
		t.Fatalf("friend accept status %d: %s", response.StatusCode, raw)
	}
	response, raw = first.request("GET", platform.FriendsPath, nil)
	if response.StatusCode != 200 {
		t.Fatalf("friends list status %d: %s", response.StatusCode, raw)
	}
	var friends []platform.FriendSummary
	if err = json.Unmarshal(raw, &friends); err != nil || len(friends) != 1 || friends[0].Player.PlayerID != second.account.PlayerID {
		t.Fatalf("unexpected friends list: %s", raw)
	}
	// Reusing the consumed refresh credential revokes the entire rotation family.
	response, _ = second.request("POST", auth.RefreshSessionPath, auth.RefreshSessionRequest{RefreshToken: second.refresh})
	if response.StatusCode != 401 {
		t.Fatalf("refresh reuse status %d", response.StatusCode)
	}
	second.refresh = rotatedRefresh
	response, _ = second.request("GET", platform.MatchesPath, nil)
	if response.StatusCode != 401 {
		t.Fatalf("family access remained valid after reuse: %d", response.StatusCode)
	}
}
