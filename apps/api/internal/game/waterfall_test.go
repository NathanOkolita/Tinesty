package game

import "testing"

func testWaterfallSchedule() []WaterfallBatch {
	schedule := make([]WaterfallBatch, 24)
	for index := range schedule {
		schedule[index] = WaterfallBatch{Letters: "QZX", Columns: []int{0, 2, 4}}
	}
	return schedule
}

func TestValidateWaterfallAcceptsFixedSchedule(t *testing.T) {
	result, err := ValidateWaterfall(testWaterfallSchedule(), nil, 120_000)
	if err != nil {
		t.Fatal(err)
	}
	if result.WordCount != 0 || result.Score != 0 {
		t.Fatalf("unexpected result: %+v", result)
	}
}

func TestValidateWaterfallRejectsDuplicateColumns(t *testing.T) {
	schedule := testWaterfallSchedule()
	schedule[0].Columns = []int{1, 1, 2}
	if _, err := ValidateWaterfall(schedule, nil, 0); err == nil {
		t.Fatal("expected duplicate columns to be rejected")
	}
}

func TestValidateWaterfallKeepsWordsAfterTheyLeaveBoard(t *testing.T) {
	schedule := testWaterfallSchedule()
	schedule[0] = WaterfallBatch{Letters: "NOQ", Columns: []int{0, 1, 4}}
	result, err := ValidateWaterfall(schedule, nil, 120_000)
	if err != nil {
		t.Fatal(err)
	}
	if result.WordCount != 1 || result.Score != 20 {
		t.Fatalf("expected departed word NO to remain scored, got %+v", result)
	}
	for _, row := range result.FinalBoard {
		for _, cell := range row {
			if cell != nil && (*cell == "N" || *cell == "O") {
				t.Fatal("expected the departed word's letters to stay gone")
			}
		}
	}
}

func TestWaterfallDoesNotRecycleSchedule(t *testing.T) {
	board := make(Board, 11)
	for row := range board {
		board[row] = make([]Cell, 7)
	}
	for _, batch := range testWaterfallSchedule() {
		applyWaterfallBatch(board, batch)
	}
	applyWaterfallBatch(board, WaterfallBatch{})
	for _, cell := range board[0] {
		if cell != nil {
			t.Fatal("expected an empty row after the fixed schedule was exhausted")
		}
	}
}

func TestWaterfallRecognizesSine(t *testing.T) {
	board := make(Board, 11)
	for row := range board {
		board[row] = make([]Cell, 7)
	}
	for col, value := range []string{"S", "I", "N", "E"} {
		letter := value
		board[0][col] = &letter
	}
	result := boardWords(board)
	if len(result) != 1 || result[0] != "SINE" {
		t.Fatalf("expected SINE to be recognized, got %v", result)
	}
}
