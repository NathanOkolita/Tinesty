// Package transport contains the deterministic Transport Tinesty domain
// engine. It deliberately has no HTTP, database, UI, clock, or platform
// dependencies so the same transitions can run natively and through WebAssembly.
package transport

import (
	"errors"
	"fmt"
)

const (
	StateSchemaVersion = 1
	RulesVersion       = "transport-poc-1"
)

type State struct {
	SchemaVersion int     `json:"schemaVersion"`
	RulesVersion  string  `json:"rulesVersion"`
	Revision      uint64  `json:"revision"`
	RandomState   uint32  `json:"randomState"`
	Total         int64   `json:"total"`
	Events        []Event `json:"events"`
}

type Event struct {
	CommandID   string `json:"commandId"`
	Revision    uint64 `json:"revision"`
	Type        string `json:"type"`
	Amount      int64  `json:"amount"`
	RandomValue uint32 `json:"randomValue"`
}

type Command struct {
	ID               string `json:"id"`
	ExpectedRevision uint64 `json:"expectedRevision"`
	Type             string `json:"type"`
	Amount           int64  `json:"amount"`
}

type Rejection struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

type Result struct {
	OK        bool       `json:"ok"`
	State     *State     `json:"state,omitempty"`
	Rejection *Rejection `json:"rejection,omitempty"`
}

func New(seed uint32) State {
	if seed == 0 {
		seed = 0x6d2b79f5
	}
	return State{
		SchemaVersion: StateSchemaVersion,
		RulesVersion:  RulesVersion,
		RandomState:   seed,
		Events:        make([]Event, 0),
	}
}

func ValidateState(state State) error {
	if state.SchemaVersion != StateSchemaVersion {
		return fmt.Errorf("unsupported state schema version %d", state.SchemaVersion)
	}
	if state.RulesVersion != RulesVersion {
		return fmt.Errorf("unsupported rules version %q", state.RulesVersion)
	}
	if state.RandomState == 0 {
		return errors.New("random state must not be zero")
	}
	if uint64(len(state.Events)) != state.Revision {
		return errors.New("event count must match state revision")
	}
	for index, event := range state.Events {
		if event.CommandID == "" {
			return fmt.Errorf("event %d has no command id", index)
		}
		if event.Revision != uint64(index+1) {
			return fmt.Errorf("event %d has invalid revision", index)
		}
	}
	return nil
}

// Apply performs the proof-of-concept transition. poc.advance is intentionally
// not a gameplay rule; it proves deterministic, idempotent state transitions
// through both the native Go and WebAssembly adapters.
func Apply(state State, command Command) Result {
	if err := ValidateState(state); err != nil {
		return reject("invalid_state", err.Error())
	}
	if command.ID == "" {
		return reject("missing_command_id", "A command id is required")
	}
	for _, event := range state.Events {
		if event.CommandID != command.ID {
			continue
		}
		if event.Type == command.Type && event.Amount == command.Amount {
			copy := cloneState(state)
			return Result{OK: true, State: &copy}
		}
		return reject("duplicate_command_id", "The command id was already used for another action")
	}
	if command.ExpectedRevision != state.Revision {
		return reject("stale_revision", fmt.Sprintf("Expected revision %d, received %d", state.Revision, command.ExpectedRevision))
	}
	if command.Type != "poc.advance" {
		return reject("unknown_command", "The proof-of-concept engine supports only poc.advance")
	}
	if command.Amount < 1 || command.Amount > 1_000_000 {
		return reject("invalid_amount", "Advance amount must be between 1 and 1000000")
	}

	next := cloneState(state)
	next.RandomState = nextRandom(next.RandomState)
	next.Revision++
	next.Total += command.Amount
	next.Events = append(next.Events, Event{
		CommandID:   command.ID,
		Revision:    next.Revision,
		Type:        command.Type,
		Amount:      command.Amount,
		RandomValue: next.RandomState,
	})
	return Result{OK: true, State: &next}
}

func nextRandom(state uint32) uint32 {
	state ^= state << 13
	state ^= state >> 17
	state ^= state << 5
	if state == 0 {
		return 0x6d2b79f5
	}
	return state
}

func cloneState(state State) State {
	copy := state
	copy.Events = append([]Event(nil), state.Events...)
	return copy
}

func reject(code, message string) Result {
	return Result{OK: false, Rejection: &Rejection{Code: code, Message: message}}
}
