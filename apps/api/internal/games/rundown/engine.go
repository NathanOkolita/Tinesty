package rundown

import (
	"encoding/binary"
	"errors"
	"fmt"
	"math/rand/v2"
	"sort"
)

const RulesVersion = "run-down-online-1"

var colors = [...]string{"violet", "cyan", "amber", "rose"}
var ranks = [...]string{"2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"}

type Participant struct {
	PlayerID    string `json:"playerId"`
	DisplayName string `json:"displayName"`
}

type Tile struct {
	ID    string `json:"id"`
	Deck  int    `json:"deck"`
	Color string `json:"color"`
	Rank  string `json:"rank"`
}

type Player struct {
	PlayerID       string `json:"playerId"`
	DisplayName    string `json:"displayName"`
	SetupCards     []Tile `json:"setupCards"`
	Hand           []Tile `json:"hand"`
	FaceUp         []Tile `json:"faceUp"`
	FaceDown       []Tile `json:"faceDown"`
	SetupConfirmed bool   `json:"setupConfirmed"`
}

type State struct {
	RulesVersion    string   `json:"rulesVersion"`
	Phase           string   `json:"phase"`
	Players         []Player `json:"players"`
	DrawPile        []Tile   `json:"drawPile"`
	Pile            []Tile   `json:"pile"`
	Cleared         []Tile   `json:"cleared"`
	StarterPlayerID string   `json:"starterPlayerId"`
	CurrentPlayerID string   `json:"currentPlayerId"`
	TurnNumber      int      `json:"turnNumber"`
	WinnerPlayerID  string   `json:"winnerPlayerId,omitempty"`
}

type PlayerView struct {
	PlayerID       string `json:"playerId"`
	DisplayName    string `json:"displayName"`
	SetupConfirmed bool   `json:"setupConfirmed"`
	SetupCount     int    `json:"setupCount"`
	HandCount      int    `json:"handCount"`
	FaceDownCount  int    `json:"faceDownCount"`
	SetupCards     []Tile `json:"setupCards,omitempty"`
	Hand           []Tile `json:"hand,omitempty"`
	FaceUp         []Tile `json:"faceUp"`
}

type View struct {
	RulesVersion    string       `json:"rulesVersion"`
	Phase           string       `json:"phase"`
	Players         []PlayerView `json:"players"`
	DrawPileCount   int          `json:"drawPileCount"`
	Pile            []Tile       `json:"pile"`
	ClearedCount    int          `json:"clearedCount"`
	CurrentPlayerID string       `json:"currentPlayerId"`
	TurnNumber      int          `json:"turnNumber"`
	WinnerPlayerID  string       `json:"winnerPlayerId,omitempty"`
}

func tiles() []Tile {
	result := make([]Tile, 0, 104)
	for deck := 1; deck <= 2; deck++ {
		for _, color := range colors {
			for _, rank := range ranks {
				result = append(result, Tile{ID: fmt.Sprintf("%d-%s-%s", deck, color, rank), Deck: deck, Color: color, Rank: rank})
			}
		}
	}
	return result
}

func NewState(participants []Participant, seed [32]byte) (State, error) {
	if len(participants) < 2 || len(participants) > 4 {
		return State{}, errors.New("Run Down requires two to four players")
	}
	seen := map[string]bool{}
	for _, participant := range participants {
		if participant.PlayerID == "" || participant.DisplayName == "" || seen[participant.PlayerID] {
			return State{}, errors.New("Run Down participants must be unique")
		}
		seen[participant.PlayerID] = true
	}
	random := rand.New(rand.NewPCG(binary.LittleEndian.Uint64(seed[:8]), binary.LittleEndian.Uint64(seed[8:16])))
	deck := tiles()
	random.Shuffle(len(deck), func(left, right int) { deck[left], deck[right] = deck[right], deck[left] })
	players := make([]Player, len(participants))
	for index, participant := range participants {
		players[index] = Player{PlayerID: participant.PlayerID, DisplayName: participant.DisplayName}
		players[index].FaceDown = append([]Tile(nil), deck[:3]...)
		deck = deck[3:]
		players[index].SetupCards = append([]Tile(nil), deck[:8]...)
		deck = deck[8:]
	}
	starter := participants[random.IntN(len(participants))].PlayerID
	return State{RulesVersion: RulesVersion, Phase: "setup", Players: players, DrawPile: deck, Pile: []Tile{}, Cleared: []Tile{}, StarterPlayerID: starter, TurnNumber: 1}, nil
}

func ConfirmSetup(state State, playerID string, tileIDs []string) (State, error) {
	if state.RulesVersion != RulesVersion || state.Phase != "setup" {
		return State{}, errors.New("Run Down is not accepting setup choices")
	}
	if len(tileIDs) != 3 {
		return State{}, errors.New("exactly three face-up tiles are required")
	}
	requested := map[string]bool{}
	for _, id := range tileIDs {
		if id == "" || requested[id] {
			return State{}, errors.New("face-up tiles must be unique")
		}
		requested[id] = true
	}
	players := append([]Player(nil), state.Players...)
	index := -1
	for candidate := range players {
		if players[candidate].PlayerID == playerID {
			index = candidate
			break
		}
	}
	if index < 0 {
		return State{}, errors.New("player is not in this match")
	}
	player := players[index]
	if player.SetupConfirmed {
		return State{}, errors.New("setup is already confirmed")
	}
	for _, tile := range player.SetupCards {
		if requested[tile.ID] {
			player.FaceUp = append(player.FaceUp, tile)
		} else {
			player.Hand = append(player.Hand, tile)
		}
	}
	if len(player.FaceUp) != 3 || len(player.Hand) != 5 {
		return State{}, errors.New("a selected tile is not in the player's setup hand")
	}
	player.SetupCards = []Tile{}
	player.SetupConfirmed = true
	players[index] = player
	state.Players = players
	allConfirmed := true
	for _, candidate := range players {
		allConfirmed = allConfirmed && candidate.SetupConfirmed
	}
	if allConfirmed {
		state.Phase = "playing"
		state.CurrentPlayerID = state.StarterPlayerID
	}
	return state, nil
}

func PublicView(state State, viewerID string) View {
	players := make([]PlayerView, 0, len(state.Players))
	for _, player := range state.Players {
		view := PlayerView{PlayerID: player.PlayerID, DisplayName: player.DisplayName, SetupConfirmed: player.SetupConfirmed, SetupCount: len(player.SetupCards), HandCount: len(player.Hand), FaceDownCount: len(player.FaceDown), FaceUp: append([]Tile(nil), player.FaceUp...)}
		if player.PlayerID == viewerID {
			view.SetupCards = append([]Tile(nil), player.SetupCards...)
			view.Hand = append([]Tile(nil), player.Hand...)
		}
		players = append(players, view)
	}
	return View{RulesVersion: state.RulesVersion, Phase: state.Phase, Players: players, DrawPileCount: len(state.DrawPile), Pile: append([]Tile(nil), state.Pile...), ClearedCount: len(state.Cleared), CurrentPlayerID: state.CurrentPlayerID, TurnNumber: state.TurnNumber, WinnerPlayerID: state.WinnerPlayerID}
}

func playerIndex(state State, playerID string) int {
	for index := range state.Players {
		if state.Players[index].PlayerID == playerID {
			return index
		}
	}
	return -1
}

func playerStage(player Player, drawCount int) string {
	if len(player.Hand) > 0 || drawCount > 0 {
		return "hand"
	}
	if len(player.FaceUp) > 0 {
		return "face-up"
	}
	if len(player.FaceDown) > 0 {
		return "face-down"
	}
	return "finished"
}

func stageTiles(player Player, drawCount int) []Tile {
	switch playerStage(player, drawCount) {
	case "hand":
		return player.Hand
	case "face-up":
		return player.FaceUp
	case "face-down":
		return player.FaceDown
	}
	return nil
}

func strength(rank string) (int, bool) {
	values := map[string]int{"3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "J": 11, "Q": 12, "K": 13, "A": 14}
	value, ok := values[rank]
	return value, ok
}

func playable(rank string, pile []Tile) bool {
	if rank == "2" || rank == "10" || len(pile) == 0 {
		return true
	}
	top := pile[len(pile)-1].Rank
	if top == "2" {
		return true
	}
	left, lok := strength(rank)
	right, rok := strength(top)
	return lok && rok && left >= right
}

func drawToFive(player *Player, drawPile *[]Tile) {
	needed := 5 - len(player.Hand)
	if needed < 1 {
		return
	}
	if needed > len(*drawPile) {
		needed = len(*drawPile)
	}
	player.Hand = append(player.Hand, (*drawPile)[:needed]...)
	*drawPile = (*drawPile)[needed:]
}

func advance(state *State) {
	index := playerIndex(*state, state.CurrentPlayerID)
	state.CurrentPlayerID = state.Players[(index+1)%len(state.Players)].PlayerID
	state.TurnNumber++
}

func finishIfOut(state *State, index int) {
	player := state.Players[index]
	if len(state.DrawPile) == 0 && len(player.Hand)+len(player.FaceUp)+len(player.FaceDown) == 0 {
		state.Phase = "finished"
		state.WinnerPlayerID = player.PlayerID
		state.CurrentPlayerID = ""
	}
}

func LegalTileIDs(state State, playerID string) []string {
	if state.Phase != "playing" || state.CurrentPlayerID != playerID {
		return nil
	}
	index := playerIndex(state, playerID)
	if index < 0 {
		return nil
	}
	player := state.Players[index]
	tiles := stageTiles(player, len(state.DrawPile))
	result := []string{}
	if playerStage(player, len(state.DrawPile)) == "face-down" {
		for _, tile := range tiles {
			result = append(result, tile.ID)
		}
		return result
	}
	for _, tile := range tiles {
		if playable(tile.Rank, state.Pile) {
			result = append(result, tile.ID)
		}
	}
	return result
}

func PickUp(state State, playerID string) (State, error) {
	if state.Phase != "playing" || state.CurrentPlayerID != playerID {
		return State{}, errors.New("it is not this player's turn")
	}
	index := playerIndex(state, playerID)
	player := state.Players[index]
	if len(state.Pile) == 0 || playerStage(player, len(state.DrawPile)) == "face-down" || len(LegalTileIDs(state, playerID)) > 0 {
		return State{}, errors.New("the pile cannot be picked up while a legal play exists")
	}
	player.Hand = append(player.Hand, state.Pile...)
	state.Pile = []Tile{}
	drawToFive(&player, &state.DrawPile)
	state.Players[index] = player
	advance(&state)
	return state, nil
}

func Play(state State, playerID string, tileIDs []string) (State, error) {
	if state.Phase != "playing" || state.CurrentPlayerID != playerID {
		return State{}, errors.New("it is not this player's turn")
	}
	index := playerIndex(state, playerID)
	player := state.Players[index]
	stage := playerStage(player, len(state.DrawPile))
	if len(tileIDs) == 0 || (stage == "face-down" && len(tileIDs) != 1) {
		return State{}, errors.New("select a valid number of tiles")
	}
	available := stageTiles(player, len(state.DrawPile))
	chosen := []Tile{}
	selected := map[string]bool{}
	for _, id := range tileIDs {
		if selected[id] {
			return State{}, errors.New("selected tiles must be unique")
		}
		selected[id] = true
		found := false
		for _, tile := range available {
			if tile.ID == id {
				chosen = append(chosen, tile)
				found = true
				break
			}
		}
		if !found {
			return State{}, errors.New("selected tile is not available")
		}
	}
	rank := chosen[0].Rank
	for _, tile := range chosen {
		if tile.Rank != rank {
			return State{}, errors.New("all played tiles must have the same rank")
		}
	}
	remove := func(values []Tile) []Tile {
		result := []Tile{}
		for _, tile := range values {
			if !selected[tile.ID] {
				result = append(result, tile)
			}
		}
		return result
	}
	switch stage {
	case "hand":
		player.Hand = remove(player.Hand)
	case "face-up":
		player.FaceUp = remove(player.FaceUp)
	case "face-down":
		player.FaceDown = remove(player.FaceDown)
	}
	state.Players[index] = player
	if !playable(rank, state.Pile) {
		player.Hand = append(player.Hand, state.Pile...)
		player.Hand = append(player.Hand, chosen...)
		state.Pile = []Tile{}
		drawToFive(&player, &state.DrawPile)
		state.Players[index] = player
		advance(&state)
		return state, nil
	}
	state.Pile = append(state.Pile, chosen...)
	count := 0
	for offset := len(state.Pile) - 1; offset >= 0 && state.Pile[offset].Rank == rank; offset-- {
		count++
	}
	clears := rank == "10" || count >= 4
	extra := rank == "2" || clears
	if clears {
		state.Cleared = append(state.Cleared, state.Pile...)
		state.Pile = []Tile{}
	}
	player = state.Players[index]
	if extra && len(player.Hand) == 0 && len(state.DrawPile) > 0 {
		drawToFive(&player, &state.DrawPile)
		state.Players[index] = player
	}
	finishIfOut(&state, index)
	if state.Phase == "finished" {
		return state, nil
	}
	if extra {
		return state, nil
	}
	drawToFive(&player, &state.DrawPile)
	state.Players[index] = player
	advance(&state)
	return state, nil
}

// PlayHidden reveals one hidden tile by position without exposing its identity
// before the command is committed. Visible stages continue to use Play with
// concrete tile identifiers.
func PlayHidden(state State, playerID string, index int) (State, error) {
	if state.Phase != "playing" || state.CurrentPlayerID != playerID {
		return State{}, errors.New("it is not this player's turn")
	}
	current := playerIndex(state, playerID)
	if current < 0 || playerStage(state.Players[current], len(state.DrawPile)) != "face-down" {
		return State{}, errors.New("a hidden tile cannot be played during this stage")
	}
	if index < 0 || index >= len(state.Players[current].FaceDown) {
		return State{}, errors.New("hidden tile position is invalid")
	}
	return Play(state, playerID, []string{state.Players[current].FaceDown[index].ID})
}

func TileCount(state State) int {
	total := len(state.DrawPile) + len(state.Pile) + len(state.Cleared)
	for _, player := range state.Players {
		total += len(player.SetupCards) + len(player.Hand) + len(player.FaceUp) + len(player.FaceDown)
	}
	return total
}

func TileIDs(values []Tile) []string {
	result := make([]string, len(values))
	for index, value := range values {
		result[index] = value.ID
	}
	sort.Strings(result)
	return result
}
