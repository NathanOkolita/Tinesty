package transport

import (
	"encoding/json"
	"os"
	"reflect"
	"testing"
)

type configGolden struct {
	Config   MatchConfig   `json:"config"`
	Density  DensityConfig `json:"density"`
	Features FeatureConfig `json:"features"`
	Costs    CostConfig    `json:"costs"`
}

func TestConfigGolden(t *testing.T) {
	data, err := os.ReadFile("testdata/setup_config.json")
	if err != nil {
		t.Fatal(err)
	}
	var golden configGolden
	if err := json.Unmarshal(data, &golden); err != nil {
		t.Fatal(err)
	}
	if err := ValidateMatchConfig(golden.Config); err != nil {
		t.Fatal(err)
	}
	if got := DensityConfigs[golden.Config.Density]; !reflect.DeepEqual(got, golden.Density) {
		t.Fatalf("density mismatch: got %+v want %+v", got, golden.Density)
	}
	if got := PresetFeatures[golden.Config.Preset]; !reflect.DeepEqual(got, golden.Features) {
		t.Fatalf("feature mismatch: got %+v want %+v", got, golden.Features)
	}
	if !reflect.DeepEqual(Costs, golden.Costs) {
		t.Fatalf("cost mismatch: got %+v want %+v", Costs, golden.Costs)
	}
	encoded, err := json.Marshal(golden.Config)
	if err != nil {
		t.Fatal(err)
	}
	var roundTrip MatchConfig
	if err := json.Unmarshal(encoded, &roundTrip); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(roundTrip, golden.Config) {
		t.Fatalf("round trip mismatch: %+v", roundTrip)
	}
}

func TestMultiplyCentsHalfAwayFromZero(t *testing.T) {
	tests := []struct{ cents, numerator, denominator, want int64 }{
		{5, 1, 2, 3}, {-5, 1, 2, -3}, {5, 3, 2, 8}, {-5, 3, 2, -8}, {10_000, 3, 2, 15_000},
	}
	for _, test := range tests {
		got, err := MultiplyCents(test.cents, test.numerator, test.denominator)
		if err != nil {
			t.Fatal(err)
		}
		if got != test.want {
			t.Fatalf("MultiplyCents(%d,%d,%d)=%d want %d", test.cents, test.numerator, test.denominator, got, test.want)
		}
	}
}

func TestValidateMatchConfigRejectsInvalidValues(t *testing.T) {
	valid := MatchConfig{RulesVersion: TransportRulesVersion, PlayerCount: 2, Preset: PresetPioneer, Victory: VictoryNetwork, Density: DensitySparse, RoundCap: RoundCap15}
	if err := ValidateMatchConfig(valid); err != nil {
		t.Fatal(err)
	}
	invalid := valid
	invalid.PlayerCount = 5
	if err := ValidateMatchConfig(invalid); err == nil {
		t.Fatal("expected invalid player count")
	}
	if _, err := MultiplyCents(100, 1, 0); err == nil {
		t.Fatal("expected invalid denominator")
	}
}
