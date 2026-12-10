package game

import (
	_ "embed"
	"errors"
	"fmt"
	"strings"
)

const (
	baseTimeMS  = 120_000
	bonusTimeMS = 20_000
)

var milestones = [...]int{10, 20, 30, 40}

//go:embed words.txt
var embeddedWords string

var words = func() map[string]struct{} {
	result := make(map[string]struct{}, 32_000)
	for _, word := range strings.Fields(embeddedWords) {
		result[word] = struct{}{}
	}
	return result
}()

type Cell *string
type Board [][]Cell

type Position struct {
	Row int `json:"r"`
	Col int `json:"c"`
}

type Move struct {
	From      Position `json:"from"`
	To        Position `json:"to"`
	ElapsedMS int      `json:"elapsedMs"`
}

type Result struct {
	Score          int
	WordCount      int
	LongestWord    string
	BoardCompleted bool
	FinalBoard     Board
	MilestoneCount int
}

type LightningStage struct {
	Word         string `json:"word"`
	InitialBoard Board  `json:"initialBoard"`
}

type LightningMove struct {
	Stage     int      `json:"stage"`
	From      Position `json:"from"`
	To        Position `json:"to"`
	ElapsedMS int      `json:"elapsedMs"`
}

// ValidateLightning replays all stages in order. Each stage is generated before
// play and stored with the challenge, including stages the publisher never saw.
func ValidateLightning(stages []LightningStage, moves []LightningMove, elapsedMS int) (Result, error) {
	if len(stages) != 10 {
		return Result{}, errors.New("lightning challenges must contain 10 stages")
	}
	for index, stage := range stages {
		expectedLength := index + 2
		word := strings.ToLower(stage.Word)
		if len(word) != expectedLength {
			return Result{}, errors.New("lightning stage word length is invalid")
		}
		if _, ok := words[word]; !ok {
			return Result{}, errors.New("lightning stage contains an invalid word")
		}
		if !ValidBoard(stage.InitialBoard) || len(stage.InitialBoard) != 11 {
			return Result{}, errors.New("lightning stage board must be 11 by 7")
		}
		letters := ""
		for _, row := range stage.InitialBoard {
			for _, cell := range row {
				if cell != nil {
					letters += *cell
				}
			}
		}
		if len(letters) != expectedLength || sortedLetters(letters) != sortedLetters(strings.ToUpper(word)) {
			return Result{}, errors.New("lightning stage board letters do not match its word")
		}
	}
	if len(moves) > 2000 || elapsedMS < 0 || elapsedMS > 24*60*60*1000 {
		return Result{}, errors.New("lightning replay duration or move list is invalid")
	}
	stageIndex, previousElapsed, score := 0, 0, 0
	current := clone(stages[0].InitialBoard)
	for _, move := range moves {
		if stageIndex >= len(stages) || move.Stage != stageIndex || move.ElapsedMS < previousElapsed || move.ElapsedMS > elapsedMS {
			return Result{}, errors.New("lightning moves must be ordered within the current stage")
		}
		if !moveLetter(current, Move{From: move.From, To: move.To, ElapsedMS: move.ElapsedMS}) {
			return Result{}, errors.New("lightning replay contains an illegal move")
		}
		previousElapsed = move.ElapsedMS
		if lightningWord(current, stageIndex+2) != "" {
			score += wordScore(stageIndex+2) + 1000
			stageIndex++
			if stageIndex < len(stages) {
				current = clone(stages[stageIndex].InitialBoard)
			}
		}
	}
	if stageIndex == len(stages) {
		score += 10000 + max(0, baseTimeMS-elapsedMS)/1000*500
	}
	longest := ""
	if stageIndex > 0 {
		longest = strings.ToLower(stages[stageIndex-1].Word)
	}
	return Result{Score: score, WordCount: stageIndex, LongestWord: longest, FinalBoard: current}, nil
}

func sortedLetters(value string) string {
	runes := []rune(value)
	for i := 1; i < len(runes); i++ {
		for j := i; j > 0 && runes[j] < runes[j-1]; j-- {
			runes[j], runes[j-1] = runes[j-1], runes[j]
		}
	}
	return string(runes)
}

func lightningWord(board Board, length int) string {
	valid, total := "", 0
	consider := func(candidate string) {
		if len(candidate) == length {
			if _, ok := words[strings.ToLower(candidate)]; ok {
				valid = candidate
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
				total++
			}
		}
	}
	for col := 0; col < len(board[0]); col++ {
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
	if total != length {
		return ""
	}
	return valid
}

func wordScore(length int) int {
	if length > 4 {
		return 10 * length * length
	}
	return 10 * length
}

func ValidBoard(board Board) bool {
	if len(board) != 11 && len(board) != 5 {
		return false
	}
	cols := 7
	if len(board) == 5 {
		cols = 5
	}
	for _, row := range board {
		if len(row) != cols {
			return false
		}
		for _, cell := range row {
			if cell != nil && (len(*cell) != 1 || (*cell)[0] < 'A' || (*cell)[0] > 'Z') {
				return false
			}
		}
	}
	return true
}

func Validate(board Board, moves []Move, elapsedMS int) (Result, error) {
	if !ValidBoard(board) {
		return Result{}, errors.New("initialBoard must be a supported board shape")
	}
	if len(moves) > 2_000 {
		return Result{}, errors.New("moves must be a valid recorded move list")
	}
	if elapsedMS < 0 {
		return Result{}, errors.New("elapsedMs must be a non-negative integer")
	}
	current := clone(board)
	previousElapsed := 0
	milestoneLevel := 0
	for _, move := range moves {
		if move.ElapsedMS < previousElapsed || move.ElapsedMS > elapsedMS {
			return Result{}, errors.New("move timestamps must be ordered within the game duration")
		}
		if !moveLetter(current, move) {
			return Result{}, errors.New("replay contains an illegal move")
		}
		previousElapsed = move.ElapsedMS
		_, count, _, _ := scoreBoard(current, 0)
		for milestoneLevel < len(milestones) && count >= milestones[milestoneLevel] {
			milestoneLevel++
		}
	}
	available := baseTimeMS + milestoneLevel*bonusTimeMS
	if elapsedMS > 24*60*60*1000 {
		return Result{}, errors.New("replay exceeds the available game time")
	}
	score, count, longest, completed := scoreBoard(current, max(0, available-elapsedMS))
	return Result{Score: score, WordCount: count, LongestWord: longest, BoardCompleted: completed, FinalBoard: current, MilestoneCount: milestoneLevel}, nil
}

func clone(board Board) Board {
	next := make(Board, len(board))
	for row := range board {
		next[row] = append([]Cell(nil), board[row]...)
	}
	return next
}

func moveLetter(board Board, move Move) bool {
	rows, cols := len(board), len(board[0])
	inside := func(p Position) bool { return p.Row >= 0 && p.Row < rows && p.Col >= 0 && p.Col < cols }
	if !inside(move.From) || !inside(move.To) || move.From == move.To || board[move.From.Row][move.From.Col] == nil || board[move.To.Row][move.To.Col] != nil {
		return false
	}
	queue := []Position{move.From}
	seen := map[Position]struct{}{move.From: {}}
	reachable := false
	directions := [...]Position{{Row: -1}, {Row: 1}, {Col: -1}, {Col: 1}}
	for len(queue) > 0 {
		position := queue[0]
		queue = queue[1:]
		if position == move.To {
			reachable = true
			break
		}
		for _, direction := range directions {
			next := Position{Row: position.Row + direction.Row, Col: position.Col + direction.Col}
			if !inside(next) {
				continue
			}
			if _, exists := seen[next]; exists {
				continue
			}
			if next != move.To && board[next.Row][next.Col] != nil {
				continue
			}
			seen[next] = struct{}{}
			queue = append(queue, next)
		}
	}
	if !reachable {
		return false
	}
	board[move.To.Row][move.To.Col] = board[move.From.Row][move.From.Col]
	board[move.From.Row][move.From.Col] = nil
	return true
}

func scoreBoard(board Board, remainingMS int) (int, int, string, bool) {
	valid := make([]string, 0, 16)
	used := make(map[string]struct{})
	consider := func(letters string, cells []string) {
		if len(letters) < 2 {
			return
		}
		if _, ok := words[strings.ToLower(letters)]; !ok {
			return
		}
		valid = append(valid, letters)
		for _, cell := range cells {
			used[cell] = struct{}{}
		}
	}
	rows, cols := len(board), len(board[0])
	for row := 0; row < rows; row++ {
		letters, cells := "", []string{}
		for col := 0; col <= cols; col++ {
			if col < cols && board[row][col] != nil {
				letters += *board[row][col]
				cells = append(cells, fmt.Sprintf("%d,%d", row, col))
			} else {
				consider(letters, cells)
				letters, cells = "", []string{}
			}
		}
	}
	for col := 0; col < cols; col++ {
		letters, cells := "", []string{}
		for row := 0; row <= rows; row++ {
			if row < rows && board[row][col] != nil {
				letters += *board[row][col]
				cells = append(cells, fmt.Sprintf("%d,%d", row, col))
			} else {
				consider(letters, cells)
				letters, cells = "", []string{}
			}
		}
	}
	subtotal := 0
	tileCount := 0
	for _, row := range board {
		for _, cell := range row {
			if cell != nil {
				tileCount++
			}
		}
	}
	for _, word := range valid {
		length := len(word)
		if length > 4 {
			subtotal += 10 * length * length
		} else {
			subtotal += 10 * length
		}
	}
	score := 0
	if len(valid) > 0 {
		score = subtotal * len(valid)
	}
	if tileCount > 0 && len(used) == tileCount {
		score += 5_000 + max(0, remainingMS)/1_000*500
	}
	longest := ""
	for _, word := range valid {
		if len(word) > len(longest) {
			longest = strings.ToLower(word)
		}
	}
	completed := tileCount > 0 && len(used) == tileCount
	return score, len(valid), longest, completed
}
