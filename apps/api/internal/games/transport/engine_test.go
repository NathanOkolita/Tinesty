package transport

import (
	"encoding/json"
	"reflect"
	"testing"
)

func TestDeterministicTransitionAndRoundTrip(t *testing.T) {
	initial := New(12345)
	command := Command{ID: "command-1", ExpectedRevision: 0, Type: "poc.advance", Amount: 7}
	first := Apply(initial, command)
	second := Apply(initial, command)
	if !first.OK || !second.OK {
		t.Fatalf("transition rejected: first=%+v second=%+v", first, second)
	}
	if !reflect.DeepEqual(first.State, second.State) {
		t.Fatalf("same seed and command produced different states")
	}
	if first.State.Total != 7 || first.State.Revision != 1 || len(first.State.Events) != 1 {
		t.Fatalf("unexpected transition state: %+v", first.State)
	}

	encoded, err := json.Marshal(first.State)
	if err != nil {
		t.Fatal(err)
	}
	var restored State
	if err := json.Unmarshal(encoded, &restored); err != nil {
		t.Fatal(err)
	}
	if err := ValidateState(restored); err != nil {
		t.Fatalf("restored state failed validation: %v", err)
	}
	if !reflect.DeepEqual(*first.State, restored) {
		t.Fatalf("state changed during serialization")
	}
}

func TestIdempotencyAndAtomicRejection(t *testing.T) {
	initial := New(99)
	command := Command{ID: "same-command", ExpectedRevision: 0, Type: "poc.advance", Amount: 3}
	accepted := Apply(initial, command)
	if !accepted.OK {
		t.Fatalf("command rejected: %+v", accepted.Rejection)
	}
	retried := Apply(*accepted.State, command)
	if !retried.OK || !reflect.DeepEqual(retried.State, accepted.State) {
		t.Fatalf("idempotent retry changed state")
	}

	conflict := command
	conflict.Amount = 4
	rejected := Apply(*accepted.State, conflict)
	if rejected.OK || rejected.Rejection == nil || rejected.Rejection.Code != "duplicate_command_id" {
		t.Fatalf("expected duplicate command rejection, got %+v", rejected)
	}
	if rejected.State != nil {
		t.Fatalf("rejected command returned mutated state")
	}
}

func TestInvokeJSONRejectsMalformedAndStaleCommands(t *testing.T) {
	malformed := InvokeJSON([]byte(`{"operation":`))
	var malformedResponse Response
	if err := json.Unmarshal(malformed, &malformedResponse); err != nil {
		t.Fatal(err)
	}
	if malformedResponse.OK || malformedResponse.Rejection.Code != "invalid_json" {
		t.Fatalf("unexpected malformed response: %s", malformed)
	}

	state := New(7)
	request := Request{
		Operation: "apply",
		State:     &state,
		Command:   &Command{ID: "stale", ExpectedRevision: 4, Type: "poc.advance", Amount: 1},
	}
	encoded, _ := json.Marshal(request)
	var response Response
	if err := json.Unmarshal(InvokeJSON(encoded), &response); err != nil {
		t.Fatal(err)
	}
	if response.OK || response.Rejection.Code != "stale_revision" {
		t.Fatalf("expected stale revision rejection, got %+v", response)
	}
}
