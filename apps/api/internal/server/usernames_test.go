package server

import (
	"strings"
	"testing"
)

func TestRandomUsernameUsesApprovedColorAnimalPlantSuffixFormat(t *testing.T) {
	for range 100 {
		username, err := randomUsername()
		if err != nil {
			t.Fatal(err)
		}
		canonical, valid := canonicalUsername(username)
		if !valid || canonical != username {
			t.Fatalf("generated invalid username %q", username)
		}
		if len(strings.Split(username, "-")) != 4 {
			t.Fatalf("expected three words and short suffix, got %q", username)
		}
	}
}

func TestCanonicalUsernameRejectsFreeFormNames(t *testing.T) {
	for _, username := range []string{"Alice", "Otter Blue", "Blue-Otter-Maple", "person@example.com"} {
		if _, valid := canonicalUsername(username); valid {
			t.Fatalf("expected %q to be rejected", username)
		}
	}
}

func TestCanonicalUsernameNormalizesCase(t *testing.T) {
	username, valid := canonicalUsername("blue-otter-maple-23456789ab")
	if !valid || username != "Blue-Otter-Maple-23456789ab" {
		t.Fatalf("unexpected canonical username %q, valid=%v", username, valid)
	}
}
