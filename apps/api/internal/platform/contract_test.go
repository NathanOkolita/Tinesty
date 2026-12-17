package platform

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestVersionedPlatformPaths(t *testing.T) {
	if MatchTurnPath("match-1") != "/v1/matches/match-1/turns" || MatchInvitationPath("match-1") != "/v1/matches/match-1/invitation" || MatchRematchPath("match-1") != "/v1/matches/match-1/rematch" {
		t.Fatal("platform paths are not versioned consistently")
	}
}

func TestFriendInvitationSummaryContainsOnlyPrivateConnectionMetadata(t *testing.T) {
	payload, err := json.Marshal(FriendInvitationSummary{InvitationID: "invite-1", Direction: "incoming", Player: PlayerSummary{PlayerID: "player-1", DisplayName: "Oliver Twist", AvatarID: "victorian_male_01", AvatarBackground: "violet"}, Status: InvitationPending})
	if err != nil {
		t.Fatal(err)
	}
	serialized := strings.ToLower(string(payload))
	for _, forbidden := range []string{"email", "phone", "location", "access_token", "refresh_token"} {
		if strings.Contains(serialized, forbidden) {
			t.Fatalf("friend invitation contains forbidden field %q", forbidden)
		}
	}
}

func TestPlatformContractsContainNoAccountPIIOrCredentials(t *testing.T) {
	payload, err := json.Marshal(struct {
		Player PlayerSummary           `json:"player"`
		Invite FriendInvitationRequest `json:"invite"`
		Match  CreateMatchRequest      `json:"match"`
	}{
		Player: PlayerSummary{PlayerID: "player-1", DisplayName: "Oliver Twist", AvatarID: "victorian_male_01", AvatarBackground: "violet"},
		Invite: FriendInvitationRequest{FriendCode: "ABCD-EFGH", IdempotencyKey: "invite-1"},
		Match:  CreateMatchRequest{GameID: "run-down", RulesVersion: "1", InvitedPlayerIDs: []string{"player-2"}, Configuration: json.RawMessage(`{}`), IdempotencyKey: "match-1"},
	})
	if err != nil {
		t.Fatal(err)
	}
	serialized := strings.ToLower(string(payload))
	for _, forbidden := range []string{"email", "password", "phone", "address", "accesstoken", "refreshtoken"} {
		if strings.Contains(serialized, forbidden) {
			t.Fatalf("platform contract contains forbidden field %q: %s", forbidden, serialized)
		}
	}
}

func TestTurnContractRequiresOptimisticRevisionAndIdempotency(t *testing.T) {
	payload, err := json.Marshal(SubmitTurnRequest{ExpectedRevision: 7, IdempotencyKey: "turn-7", Command: json.RawMessage(`{"kind":"play"}`)})
	if err != nil {
		t.Fatal(err)
	}
	var fields map[string]any
	if err := json.Unmarshal(payload, &fields); err != nil {
		t.Fatal(err)
	}
	for _, field := range []string{"expectedRevision", "idempotencyKey", "command"} {
		if _, ok := fields[field]; !ok {
			t.Fatalf("missing required turn field %q", field)
		}
	}
}
