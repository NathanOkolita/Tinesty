package transport

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"strconv"
)

const TransportRulesVersion = "transport-local-31"

const (
	FreeConstructionPlacements    = 3
	MaximumConstructionPlacements = 6
	AdditionalPlacementCents      = int64(50_000)
	RouteTilePurchaseCents        = int64(50_000)
	RouteTileSaleCents            = int64(25_000)
	MaterialPurchaseCents         = int64(25_000)
	MaterialSaleCents             = int64(12_500)
	MaterialBuyLimit              = 24
	StartingMaterialStorage       = 24
	MaterialStoragePerRoute       = 12
	BridgeCashCentsPerWaterCell   = int64(50_000)
	BridgePlacementsPerWaterCell  = 2
	BridgeStonePerWaterCell       = 2
	BridgeIronPerWaterCell        = 2
	CompetitorCrossingRouteTiles  = 2
	CompetitorCrossingPlacements  = 2
	CompetitorCrossingCashCents   = int64(50_000)
	CompetitorCrossingStone       = 2
	CompetitorCrossingIron        = 2
	RailConversionCashPerCell     = int64(50_000)
	RailConversionStonePerCell    = 2
	RailConversionIronPerCell     = 2
	RailMaintenanceCentsPerCell   = int64(7_500)
	ProtectionCashCentsPerCell    = int64(50_000)
	InfrastructureUpgradeCash    = int64(50_000)
	RoadUpgradeStonePerCell      = 4
	RailUpgradeStonePerCell      = 2
	RailUpgradeIronPerCell       = 2
	ShippingUpgradeWoodPerCell   = 2
	ShippingUpgradeIronPerCell   = 2
	ShippingPlacementCashCents    = int64(50_000)
	ShippingPlacementWood         = 2
	ShippingPlacementIron         = 2
	ShippingMaintenanceCents      = int64(5_000)
	DistributionCenterCashCents   = int64(200_000)
	DistributionCenterMaterial    = 4
	DistributionCenterStorage     = 24
	TerminalUpgradeCashCents      = int64(400_000)
	TerminalUpgradeMaterial       = 8
	TerminalUpgradeMoves          = 3
	TerminalStorage               = 48
	HubUpgradeCashCents           = int64(600_000)
	HubUpgradeMaterial            = 12
	HubUpgradeMoves               = 6
	HubStorage                    = 72
)

type CostConfig struct {
	RouteTilePurchaseCents       int64 `json:"routeTilePurchaseCents"`
	RouteTileSaleCents           int64 `json:"routeTileSaleCents"`
	MaterialPurchaseCents        int64 `json:"materialPurchaseCents"`
	MaterialSaleCents            int64 `json:"materialSaleCents"`
	MaterialBuyLimit             int   `json:"materialBuyLimit"`
	StartingMaterialStorage      int   `json:"startingMaterialStorage"`
	MaterialStoragePerRoute      int   `json:"materialStoragePerOperationalRoute"`
	BridgeCashCentsPerWaterCell  int64 `json:"bridgeCashCentsPerWaterCell"`
	BridgePlacementsPerWaterCell int   `json:"bridgePlacementsPerWaterCell"`
	BridgeStonePerWaterCell      int   `json:"bridgeStonePerWaterCell"`
	BridgeIronPerWaterCell       int   `json:"bridgeIronPerWaterCell"`
	CompetitorCrossingRouteTiles int   `json:"competitorCrossingRouteTiles"`
	CompetitorCrossingPlacements int   `json:"competitorCrossingPlacements"`
	CompetitorCrossingCashCents  int64 `json:"competitorCrossingCashCents"`
	CompetitorCrossingStone      int   `json:"competitorCrossingStone"`
	CompetitorCrossingIron       int   `json:"competitorCrossingIron"`
	RailConversionCashPerCell    int64 `json:"railConversionCashCentsPerCell"`
	RailConversionStonePerCell   int   `json:"railConversionStonePerCell"`
	RailConversionIronPerCell    int   `json:"railConversionIronPerCell"`
	RailMaintenanceCentsPerCell  int64 `json:"railMaintenanceCentsPerCell"`
	ProtectionCashCentsPerCell   int64 `json:"protectionCashCentsPerCell"`
	InfrastructureUpgradeCash   int64 `json:"infrastructureUpgradeCashCentsPerCell"`
	RoadUpgradeStonePerCell      int   `json:"roadUpgradeStonePerCell"`
	RailUpgradeStonePerCell      int   `json:"railUpgradeStonePerCell"`
	RailUpgradeIronPerCell       int   `json:"railUpgradeIronPerCell"`
	ShippingUpgradeWoodPerCell   int   `json:"shippingUpgradeWoodPerCell"`
	ShippingUpgradeIronPerCell   int   `json:"shippingUpgradeIronPerCell"`
	ShippingPlacementCashCents   int64 `json:"shippingPlacementCashCents"`
	ShippingPlacementWood        int   `json:"shippingPlacementWood"`
	ShippingPlacementIron        int   `json:"shippingPlacementIron"`
	ShippingMaintenanceCents     int64 `json:"shippingMaintenanceCentsPerCell"`
	DistributionCenterCashCents  int64 `json:"distributionCenterCashCents"`
	DistributionCenterMaterial   int   `json:"distributionCenterMaterialCost"`
	DistributionCenterStorage    int   `json:"distributionCenterStorage"`
	TerminalUpgradeCashCents     int64 `json:"terminalUpgradeCashCents"`
	TerminalUpgradeMaterial      int   `json:"terminalUpgradeMaterialCost"`
	TerminalUpgradeMoves         int   `json:"terminalUpgradeDevelopmentMoves"`
	TerminalStorage              int   `json:"terminalStorage"`
	HubUpgradeCashCents          int64 `json:"hubUpgradeCashCents"`
	HubUpgradeMaterial           int   `json:"hubUpgradeMaterialCost"`
	HubUpgradeMoves              int   `json:"hubUpgradeDevelopmentMoves"`
	HubStorage                   int   `json:"hubStorage"`
}

var Costs = CostConfig{
	RouteTilePurchaseCents: RouteTilePurchaseCents, RouteTileSaleCents: RouteTileSaleCents,
	MaterialPurchaseCents: MaterialPurchaseCents, MaterialSaleCents: MaterialSaleCents,
	MaterialBuyLimit: MaterialBuyLimit, StartingMaterialStorage: StartingMaterialStorage,
	MaterialStoragePerRoute: MaterialStoragePerRoute, BridgeCashCentsPerWaterCell: BridgeCashCentsPerWaterCell,
	BridgePlacementsPerWaterCell: BridgePlacementsPerWaterCell, BridgeStonePerWaterCell: BridgeStonePerWaterCell,
	BridgeIronPerWaterCell: BridgeIronPerWaterCell, CompetitorCrossingRouteTiles: CompetitorCrossingRouteTiles,
	CompetitorCrossingPlacements: CompetitorCrossingPlacements, CompetitorCrossingCashCents: CompetitorCrossingCashCents,
	CompetitorCrossingStone: CompetitorCrossingStone, CompetitorCrossingIron: CompetitorCrossingIron,
	RailConversionCashPerCell: RailConversionCashPerCell, RailConversionStonePerCell: RailConversionStonePerCell,
	RailConversionIronPerCell: RailConversionIronPerCell, RailMaintenanceCentsPerCell: RailMaintenanceCentsPerCell,
	ProtectionCashCentsPerCell: ProtectionCashCentsPerCell,
	InfrastructureUpgradeCash: InfrastructureUpgradeCash, RoadUpgradeStonePerCell: RoadUpgradeStonePerCell,
	RailUpgradeStonePerCell: RailUpgradeStonePerCell, RailUpgradeIronPerCell: RailUpgradeIronPerCell,
	ShippingUpgradeWoodPerCell: ShippingUpgradeWoodPerCell, ShippingUpgradeIronPerCell: ShippingUpgradeIronPerCell,
	ShippingPlacementCashCents: ShippingPlacementCashCents, ShippingPlacementWood: ShippingPlacementWood,
	ShippingPlacementIron: ShippingPlacementIron, ShippingMaintenanceCents: ShippingMaintenanceCents,
	DistributionCenterCashCents: DistributionCenterCashCents, DistributionCenterMaterial: DistributionCenterMaterial,
	DistributionCenterStorage: DistributionCenterStorage, TerminalUpgradeCashCents: TerminalUpgradeCashCents,
	TerminalUpgradeMaterial: TerminalUpgradeMaterial, TerminalUpgradeMoves: TerminalUpgradeMoves,
	TerminalStorage: TerminalStorage, HubUpgradeCashCents: HubUpgradeCashCents,
	HubUpgradeMaterial: HubUpgradeMaterial, HubUpgradeMoves: HubUpgradeMoves, HubStorage: HubStorage,
}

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
