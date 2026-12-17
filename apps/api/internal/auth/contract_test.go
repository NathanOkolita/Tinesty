package auth

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestApprovedSessionLifetimes(t *testing.T) {
	if AccessTokenLifetime != 24*time.Hour {
		t.Fatalf("access token lifetime = %s", AccessTokenLifetime)
	}
	if RefreshInactivityTimeout != 30*24*time.Hour {
		t.Fatalf("refresh inactivity timeout = %s", RefreshInactivityTimeout)
	}
}

func TestProviderAssertionContractContainsNoProfilePII(t *testing.T) {
	payload, err := json.Marshal(ProviderAssertionRequest{
		Provider:  ProviderApple,
		Assertion: "provider-assertion",
		Nonce:     "one-time-nonce",
	})
	if err != nil {
		t.Fatal(err)
	}
	serialized := string(payload)
	for _, forbidden := range []string{"email", "password", "photo", "phone", "name"} {
		if strings.Contains(serialized, forbidden) {
			t.Fatalf("provider request contains forbidden field %q: %s", forbidden, serialized)
		}
	}
}

func TestSessionAccountContainsOnlyApprovedPublicFields(t *testing.T) {
	payload, err := json.Marshal(Account{
		PlayerID:         "player-1",
		DisplayName:      "Oliver Twist",
		AvatarID:         "victorian_male_01",
		AvatarBackground: "violet",
		FriendCode:       "7K4M-2P9Q",
	})
	if err != nil {
		t.Fatal(err)
	}
	var fields map[string]any
	if err := json.Unmarshal(payload, &fields); err != nil {
		t.Fatal(err)
	}
	for _, expected := range []string{"playerId", "displayName", "avatarId", "avatarBackground", "friendCode"} {
		if _, ok := fields[expected]; !ok {
			t.Fatalf("missing field %q", expected)
		}
	}
	if len(fields) != 5 {
		t.Fatalf("account serialized %d fields, want 5: %s", len(fields), payload)
	}
}
