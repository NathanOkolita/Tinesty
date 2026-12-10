package game

import "testing"

func letter(value string) Cell { return &value }

func TestValidateScoresACompletedBoard(t *testing.T) {
	board := make(Board, 11)
	for row := range board {
		board[row] = make([]Cell, 7)
	}
	board[0][0] = letter("N")
	board[0][2] = letter("O")

	result, err := Validate(board, []Move{{From: Position{Row: 0, Col: 2}, To: Position{Row: 0, Col: 1}, ElapsedMS: 1_000}}, 1_000)
	if err != nil {
		t.Fatalf("Validate() error = %v", err)
	}
	if result.WordCount != 1 {
		t.Fatalf("WordCount = %d, want 1", result.WordCount)
	}
	if result.Score != 64_520 {
		t.Fatalf("Score = %d, want 64520", result.Score)
	}
}

func TestValidateRejectsIllegalMove(t *testing.T) {
	board := make(Board, 5)
	for row := range board {
		board[row] = make([]Cell, 5)
	}
	board[0][0] = letter("A")
	board[0][1] = letter("B")

	_, err := Validate(board, []Move{{From: Position{Row: 0, Col: 0}, To: Position{Row: 0, Col: 1}}}, 0)
	if err == nil {
		t.Fatal("Validate() accepted a move onto an occupied cell")
	}
}

func TestValidBoardSupportsAdultAndKidsDimensions(t *testing.T) {
	adult := make(Board, 11)
	for row := range adult {
		adult[row] = make([]Cell, 7)
	}
	kids := make(Board, 5)
	for row := range kids {
		kids[row] = make([]Cell, 5)
	}
	invalid := make(Board, 6)
	for row := range invalid {
		invalid[row] = make([]Cell, 6)
	}

	if !ValidBoard(adult) || !ValidBoard(kids) {
		t.Fatal("supported board was rejected")
	}
	if ValidBoard(invalid) {
		t.Fatal("unsupported board was accepted")
	}
}
