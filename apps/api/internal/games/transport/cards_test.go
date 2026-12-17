package transport

import (
	"encoding/json"
	"os"
	"reflect"
	"testing"
)

func TestActionCardCatalogMatchesSharedFixture(t *testing.T) {
	data, err := os.ReadFile("testdata/action_cards.json")
	if err != nil {
		t.Fatal(err)
	}
	var fixture []ActionCardDefinition
	if err := json.Unmarshal(data, &fixture); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(ActionCardDefinitions, fixture) {
		t.Fatalf("Go action-card catalog does not match shared fixture")
	}
	if len(ActionCardDefinitions) != 22 {
		t.Fatalf("got %d action-card variants, want 22", len(ActionCardDefinitions))
	}
	total := 0
	seen := map[string]bool{}
	for _, card := range ActionCardDefinitions {
		if card.ID == "" || card.Name == "" || card.Variant == "" || card.Copies < 1 || seen[card.ID] {
			t.Fatalf("invalid action-card definition: %+v", card)
		}
		seen[card.ID] = true
		total += card.Copies
	}
	if total != 45 {
		t.Fatalf("got %d action cards, want 45", total)
	}
}
