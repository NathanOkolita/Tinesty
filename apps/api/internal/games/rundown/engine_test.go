package rundown

import (
	"reflect"
	"testing"
)

func TestRunDownSetupIsDeterministicConservingAndPrivate(t *testing.T) {
	participants := []Participant{{PlayerID: "one", DisplayName: "Brave Bear"}, {PlayerID: "two", DisplayName: "Calm Fox"}}
	state, err := NewState(participants, [32]byte{1, 2, 3})
	if err != nil {
		t.Fatal(err)
	}
	other, _ := NewState(participants, [32]byte{1, 2, 3})
	if !reflect.DeepEqual(state, other) {
		t.Fatal("same seed did not reproduce setup")
	}
	if len(state.DrawPile) != 82 || len(state.Players[0].FaceDown) != 3 || len(state.Players[0].SetupCards) != 8 {
		t.Fatal("setup did not conserve 104 tiles")
	}
	view := PublicView(state, "one")
	if len(view.Players[0].SetupCards) != 8 || len(view.Players[1].SetupCards) != 0 || len(view.Players[0].FaceUp) != 0 {
		t.Fatal("private setup cards leaked or disappeared")
	}
}

func TestRunDownSetupConfirmationIsAuthoritative(t *testing.T) {
	state, _ := NewState([]Participant{{PlayerID: "one", DisplayName: "Brave Bear"}, {PlayerID: "two", DisplayName: "Calm Fox"}}, [32]byte{4})
	choices := []string{state.Players[0].SetupCards[0].ID, state.Players[0].SetupCards[1].ID, state.Players[0].SetupCards[2].ID}
	next, err := ConfirmSetup(state, "one", choices)
	if err != nil {
		t.Fatal(err)
	}
	if len(next.Players[0].FaceUp) != 3 || len(next.Players[0].Hand) != 5 || !next.Players[0].SetupConfirmed {
		t.Fatal("valid setup was not committed")
	}
	if _, err := ConfirmSetup(state, "one", []string{"forged", choices[1], choices[2]}); err == nil {
		t.Fatal("forged setup tile was accepted")
	}
	second := []string{next.Players[1].SetupCards[0].ID, next.Players[1].SetupCards[1].ID, next.Players[1].SetupCards[2].ID}
	final, err := ConfirmSetup(next, "two", second)
	if err != nil {
		t.Fatal(err)
	}
	if final.Phase != "playing" || final.CurrentPlayerID != final.StarterPlayerID {
		t.Fatal("all confirmations did not start play")
	}
}

func TestRunDownPlayEnforcesTurnOwnershipAndConservesTiles(t *testing.T) {
	state, _ := NewState([]Participant{{PlayerID: "one", DisplayName: "Brave Bear"}, {PlayerID: "two", DisplayName: "Calm Fox"}}, [32]byte{8})
	for _, id := range []string{"one", "two"} {
		index := playerIndex(state, id)
		choices := []string{state.Players[index].SetupCards[0].ID, state.Players[index].SetupCards[1].ID, state.Players[index].SetupCards[2].ID}
		state, _ = ConfirmSetup(state, id, choices)
	}
	other := "one"
	if state.CurrentPlayerID == other {
		other = "two"
	}
	if _, err := Play(state, other, []string{state.Players[playerIndex(state, other)].Hand[0].ID}); err == nil {
		t.Fatal("out-of-turn play was accepted")
	}
	legal := LegalTileIDs(state, state.CurrentPlayerID)
	if len(legal) > 0 {
		next, err := Play(state, state.CurrentPlayerID, []string{legal[0]})
		if err != nil {
			t.Fatal(err)
		}
		if TileCount(next) != 104 {
			t.Fatalf("tile count=%d", TileCount(next))
		}
	}
}

func TestRunDownHiddenPlayUsesPositionWithoutPublishingIdentity(t *testing.T) {
	state := State{
		RulesVersion: RulesVersion,
		Phase:        "playing",
		Players: []Player{
			{PlayerID: "one", DisplayName: "Brave Bear", SetupConfirmed: true, FaceDown: []Tile{{ID: "secret", Deck: 1, Color: "rose", Rank: "3"}}},
			{PlayerID: "two", DisplayName: "Calm Fox", SetupConfirmed: true, Hand: []Tile{{ID: "other", Deck: 1, Color: "cyan", Rank: "3"}}},
		},
		CurrentPlayerID: "one",
		Pile:            []Tile{{ID: "top", Deck: 1, Color: "amber", Rank: "K"}},
	}
	view := PublicView(state, "one")
	if len(view.Players[0].Hand) != 0 || view.Players[0].FaceDownCount != 1 {
		t.Fatal("hidden tile identity leaked through the public view")
	}
	next, err := PlayHidden(state, "one", 0)
	if err != nil {
		t.Fatal(err)
	}
	if len(next.Players[0].FaceDown) != 0 || len(next.Players[0].Hand) != 2 {
		t.Fatal("illegal hidden reveal did not move the pile and revealed tile into the hand")
	}
	if _, err := PlayHidden(state, "one", 1); err == nil {
		t.Fatal("out-of-range hidden position was accepted")
	}
}
