package transport

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"strconv"
)

const TransportRulesVersion = "transport-local-1"

type Preset string
type Victory string
type Density string
type RoundCap string

const (
	PresetPioneer     Preset   = "pioneer"
	PresetMerchant    Preset   = "merchant"
	PresetDynasty     Preset   = "dynasty"
	VictoryNetwork    Victory  = "network"
	VictoryWealth     Victory  = "wealth"
	DensitySparse     Density  = "sparse"
	DensityModerate   Density  = "moderate"
	DensityDense      Density  = "dense"
	RoundCap15        RoundCap = "15"
	RoundCap25        RoundCap = "25"
	RoundCap40        RoundCap = "40"
	RoundCap60        RoundCap = "60"
	RoundCapUnlimited RoundCap = "unlimited"
)

type MatchConfig struct {
	RulesVersion string   `json:"rulesVersion"`
	PlayerCount  int      `json:"playerCount"`
	Preset       Preset   `json:"preset"`
	Victory      Victory  `json:"victory"`
	Density      Density  `json:"density"`
	RoundCap     RoundCap `json:"roundCap"`
}

type DensityConfig struct {
	TownCount       int      `json:"townCount"`
	TileBankCount   int      `json:"tileBankCount"`
	DefaultRoundCap RoundCap `json:"defaultRoundCap"`
}

type FeatureConfig struct {
	Resources              bool `json:"resources"`
	Trading                bool `json:"trading"`
	Protection             bool `json:"protection"`
	HostileActions         bool `json:"hostileActions"`
	ActionCards            bool `json:"actionCards"`
	AdvancedInfrastructure bool `json:"advancedInfrastructure"`
}

var DensityConfigs = map[Density]DensityConfig{
	DensitySparse:   {TownCount: 10, TileBankCount: 90, DefaultRoundCap: RoundCap15},
	DensityModerate: {TownCount: 16, TileBankCount: 120, DefaultRoundCap: RoundCap25},
	DensityDense:    {TownCount: 24, TileBankCount: 150, DefaultRoundCap: RoundCap40},
}

var PresetFeatures = map[Preset]FeatureConfig{
	PresetPioneer:  {},
	PresetMerchant: {Resources: true, Trading: true, Protection: true, HostileActions: true, ActionCards: true},
	PresetDynasty:  {Resources: true, Trading: true, Protection: true, HostileActions: true, ActionCards: true, AdvancedInfrastructure: true},
}

func (cap *RoundCap) UnmarshalJSON(data []byte) error {
	if bytes.Equal(data, []byte(`"unlimited"`)) {
		*cap = RoundCapUnlimited
		return nil
	}
	var number int
	if err := json.Unmarshal(data, &number); err != nil {
		return errors.New("roundCap must be 15, 25, 40, 60, or unlimited")
	}
	*cap = RoundCap(strconv.Itoa(number))
	return nil
}

func (cap RoundCap) MarshalJSON() ([]byte, error) {
	if cap == RoundCapUnlimited {
		return json.Marshal(string(cap))
	}
	number, err := strconv.Atoi(string(cap))
	if err != nil {
		return nil, errors.New("roundCap is invalid")
	}
	return json.Marshal(number)
}

func ValidateMatchConfig(config MatchConfig) error {
	if config.RulesVersion != TransportRulesVersion {
		return fmt.Errorf("unsupported Transport rules version %q", config.RulesVersion)
	}
	if config.PlayerCount < 2 || config.PlayerCount > 4 {
		return errors.New("Transport requires two to four players")
	}
	if _, ok := PresetFeatures[config.Preset]; !ok {
		return fmt.Errorf("unknown Transport preset %q", config.Preset)
	}
	if config.Victory != VictoryNetwork && config.Victory != VictoryWealth {
		return fmt.Errorf("unknown Transport victory %q", config.Victory)
	}
	if _, ok := DensityConfigs[config.Density]; !ok {
		return fmt.Errorf("unknown Transport density %q", config.Density)
	}
	switch config.RoundCap {
	case RoundCap15, RoundCap25, RoundCap40, RoundCap60, RoundCapUnlimited:
		return nil
	default:
		return fmt.Errorf("unknown Transport round cap %q", config.RoundCap)
	}
}

// MultiplyCents applies an exact rational multiplier and rounds half cents away from zero.
func MultiplyCents(cents, numerator, denominator int64) (int64, error) {
	if numerator < 0 || denominator <= 0 {
		return 0, errors.New("currency multiplier requires a nonnegative numerator and positive denominator")
	}
	product := new(big.Int).Mul(big.NewInt(cents), big.NewInt(numerator))
	divisor := big.NewInt(denominator)
	quotient, remainder := new(big.Int), new(big.Int)
	quotient.QuoRem(product, divisor, remainder)
	absRemainder := new(big.Int).Abs(new(big.Int).Set(remainder))
	if new(big.Int).Mul(absRemainder, big.NewInt(2)).Cmp(divisor) >= 0 {
		if product.Sign() < 0 {
			quotient.Sub(quotient, big.NewInt(1))
		} else {
			quotient.Add(quotient, big.NewInt(1))
		}
	}
	if !quotient.IsInt64() {
		return 0, errors.New("currency result exceeds int64")
	}
	return quotient.Int64(), nil
}
