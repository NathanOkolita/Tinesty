package game

import (
	"errors"
	"strings"
)

const waterfallBatchCount = 24
const waterfallDropMS = 10_000

type WaterfallBatch struct {
	Letters string `json:"letters"`
	Columns []int  `json:"columns"`
}

// ValidateWaterfall replays the fixed 72-letter schedule and player moves. The
// schedule is part of the challenge, so every player receives identical drops.
func ValidateWaterfall(schedule []WaterfallBatch, moves []Move, elapsedMS int) (Result, error) {
	if err := validateWaterfallSchedule(schedule); err != nil {
		return Result{}, err
	}
	if len(moves) > 2_000 || elapsedMS < 0 {
		return Result{}, errors.New("waterfall duration or move list is invalid")
	}
	board := make(Board, 11)
	for row := range board {
		board[row] = make([]Cell, 7)
	}
	found := make(map[string]struct{})
	score, milestoneLevel, nextBatch, previousElapsed := 0, 0, 0, 0
	collect := func() {
		for _, word := range boardWords(board) {
			key := strings.ToLower(word)
			if _, exists := found[key]; exists {
				continue
			}
			found[key] = struct{}{}
			score += wordScore(len(word))
		}
		milestoneLevel = len(found) / 10
	}
	applyThrough := func(at int) {
		for nextBatch*waterfallDropMS <= at {
			if nextBatch < len(schedule) {
				applyWaterfallBatch(board, schedule[nextBatch])
			} else {
				// Keep the waterfall moving after all 72 letters have appeared,
				// but never recycle letters from the fixed schedule.
				applyWaterfallBatch(board, WaterfallBatch{})
			}
			nextBatch++
			collect()
		}
	}
	applyThrough(0)
	for _, move := range moves {
		if move.ElapsedMS < previousElapsed || move.ElapsedMS > elapsedMS {
			return Result{}, errors.New("waterfall moves must be ordered within the game duration")
		}
		applyThrough(move.ElapsedMS)
		if move.ElapsedMS > baseTimeMS+milestoneLevel*bonusTimeMS+2_000 {
			return Result{}, errors.New("waterfall move exceeds the available game time")
		}
		if !moveLetter(board, move) {
			return Result{}, errors.New("waterfall replay contains an illegal move")
		}
		collect()
		previousElapsed = move.ElapsedMS
	}
	applyThrough(elapsedMS)
	if elapsedMS > baseTimeMS+milestoneLevel*bonusTimeMS+2_000 {
		return Result{}, errors.New("waterfall replay exceeds the available game time")
	}
	longest := ""
	for word := range found {
		if len(word) > len(longest) {
			longest = word
		}
	}
	return Result{Score: score, WordCount: len(found), LongestWord: longest, FinalBoard: board, MilestoneCount: milestoneLevel}, nil
}

func validateWaterfallSchedule(schedule []WaterfallBatch) error {
	if len(schedule) != waterfallBatchCount {
		return errors.New("waterfall challenges must contain 24 batches")
	}
	for _, batch := range schedule {
		if len(batch.Letters) != 3 || len(batch.Columns) != 3 {
			return errors.New("each waterfall batch must contain three letters and columns")
		}
		seen := make(map[int]struct{}, 3)
		for index, column := range batch.Columns {
			letter := batch.Letters[index]
			if letter < 'A' || letter > 'Z' || column < 0 || column >= 7 {
				return errors.New("waterfall batch contains an invalid letter or column")
			}
			if _, exists := seen[column]; exists {
				return errors.New("waterfall batch columns must be unique")
			}
			seen[column] = struct{}{}
		}
	}
	return nil
}

func applyWaterfallBatch(board Board, batch WaterfallBatch) {
	for row := len(board) - 1; row > 0; row-- {
		copy(board[row], board[row-1])
	}
	for col := range board[0] {
		board[0][col] = nil
	}
	for index, column := range batch.Columns {
		letter := string(batch.Letters[index])
		board[0][column] = &letter
	}
}

func boardWords(board Board) []string {
	result := make([]string, 0, 16)
	consider := func(value string) {
		if len(value) >= 2 {
			if _, ok := words[strings.ToLower(value)]; ok {
				result = append(result, value)
			}
		}
	}
	for _, row := range board {
		run := ""
		for _, cell := range append(row, nil) {
			if cell == nil {
				consider(run)
				run = ""
			} else {
				run += *cell
			}
		}
	}
	for col := range board[0] {
		run := ""
		for row := 0; row <= len(board); row++ {
			if row == len(board) || board[row][col] == nil {
				consider(run)
				run = ""
			} else {
				run += *board[row][col]
			}
		}
	}
	return result
}
