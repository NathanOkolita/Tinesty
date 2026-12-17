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

type resourceRollGolden struct {
	Cases []struct {
		Roll     uint32   `json:"roll"`
		Resource Resource `json:"resource"`
	} `json:"cases"`
}

type resourceQuotaGolden struct {
	Cases []struct {
		LandCells int              `json:"landCells"`
		Quotas    map[Resource]int `json:"quotas"`
	} `json:"cases"`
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

func TestResourceRollGolden(t *testing.T) {
	data, err := os.ReadFile("testdata/resource_rolls.json")
	if err != nil {
		t.Fatal(err)
	}
	var golden resourceRollGolden
	if err := json.Unmarshal(data, &golden); err != nil {
		t.Fatal(err)
	}
	for _, test := range golden.Cases {
		got, err := ResourceForRoll(test.Roll)
		if err != nil {
			t.Fatal(err)
		}
		if got != test.Resource {
			t.Fatalf("resource roll %d = %s want %s", test.Roll, got, test.Resource)
		}
	}
	if _, err := ResourceForRoll(100); err == nil {
		t.Fatal("expected out-of-range resource roll to fail")
	}
}

func TestResourceQuotasGolden(t *testing.T) {
	data, err := os.ReadFile("testdata/resource_quotas.json")
	if err != nil {
		t.Fatal(err)
	}
	var golden resourceQuotaGolden
	if err := json.Unmarshal(data, &golden); err != nil {
		t.Fatal(err)
	}
	for _, test := range golden.Cases {
		got, err := ResourceQuotas(test.LandCells)
		if err != nil {
			t.Fatal(err)
		}
		if !reflect.DeepEqual(got, test.Quotas) {
			t.Fatalf("resource quota %d = %+v want %+v", test.LandCells, got, test.Quotas)
		}
	}
	if _, err := ResourceQuotas(-1); err == nil {
		t.Fatal("expected negative land count to fail")
	}
}
