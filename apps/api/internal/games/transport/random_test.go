package transport

import (
	"encoding/json"
	"os"
	"reflect"
	"testing"
)

type randomGolden struct {
	Seed      uint32        `json:"seed"`
	Initial   RandomStreams `json:"initial"`
	DrawBound uint32        `json:"drawBound"`
	Draws     RandomStreams `json:"draws"`
	After     RandomStreams `json:"after"`
}

func TestRandomStreamsGoldenAndIsolation(t *testing.T) {
	data, err := os.ReadFile("testdata/random_streams.json")
	if err != nil {
		t.Fatal(err)
	}
	var golden randomGolden
	if err := json.Unmarshal(data, &golden); err != nil {
		t.Fatal(err)
	}
	streams := NewRandomStreams(golden.Seed)
	if !reflect.DeepEqual(streams, golden.Initial) {
		t.Fatalf("initial streams mismatch: got %+v want %+v", streams, golden.Initial)
	}
	for _, name := range RandomStreamNames {
		value, updated, err := DrawRandom(streams, name, golden.DrawBound)
		if err != nil {
			t.Fatal(err)
		}
		if value != golden.Draws[name] {
			t.Fatalf("%s draw = %d want %d", name, value, golden.Draws[name])
		}
		for other, previous := range streams {
			if other != name && updated[other] != previous {
				t.Fatalf("drawing %s changed independent %s stream", name, other)
			}
		}
		streams = updated
	}
	if !reflect.DeepEqual(streams, golden.After) {
		t.Fatalf("final streams mismatch: got %+v want %+v", streams, golden.After)
	}
}
