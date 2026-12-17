package transport

import "errors"

type InfrastructureAxis string
type CrossingRole string

const (
	AxisHorizontal InfrastructureAxis = "horizontal"
	AxisVertical   InfrastructureAxis = "vertical"
	CrossingNone   CrossingRole       = "none"
	CrossingUnder  CrossingRole       = "under"
	CrossingOver   CrossingRole       = "over"
)

type CompetitorCrossingRecord struct {
	ID           string              `json:"id"`
	Cell         Coordinate          `json:"cell"`
	UnderRouteID string              `json:"underRouteId"`
	OverRouteID  string              `json:"overRouteId"`
	OverAxis     *InfrastructureAxis `json:"overAxis,omitempty"`
}

type CellModeRecord struct {
	RouteID string        `json:"routeId"`
	Cell    Coordinate    `json:"cell"`
	Mode    TransportMode `json:"mode"`
}

type PhysicalInfrastructureLayer struct {
	RouteID      string        `json:"routeId"`
	OwnerID      string        `json:"ownerId"`
	Mode         TransportMode `json:"mode"`
	Directions   []Direction   `json:"directions"`
	CrossingRole CrossingRole  `json:"crossingRole"`
}

type InfrastructureIndex map[string][]PhysicalInfrastructureLayer

func directionFrom(cell, neighbor Coordinate) (Direction, bool) {
	switch {
	case neighbor.X == cell.X && neighbor.Y == cell.Y-1:
		return DirectionNorth, true
	case neighbor.X == cell.X+1 && neighbor.Y == cell.Y:
		return DirectionEast, true
	case neighbor.X == cell.X && neighbor.Y == cell.Y+1:
		return DirectionSouth, true
	case neighbor.X == cell.X-1 && neighbor.Y == cell.Y:
		return DirectionWest, true
	default:
		return "", false
	}
}

func RouteCellDirections(route RouteRecord, cell Coordinate) ([]Direction, error) {
	if err := ValidateRouteRecord(route); err != nil {
		return nil, err
	}
	found := false
	neighbors := append([]Coordinate(nil), route.Cells...)
	for _, candidate := range route.Cells {
		if coordinateKey(candidate) == coordinateKey(cell) {
			found = true
		}
	}
	if !found {
		return nil, errors.New("Transport route does not occupy that infrastructure cell")
	}
	if route.Origin != nil {
		neighbors = append(neighbors, Coordinate{X: route.Origin.X, Y: route.Origin.Y})
	}
	if route.Destination != nil {
		neighbors = append(neighbors, Coordinate{X: route.Destination.X, Y: route.Destination.Y})
	}
	seen := map[Direction]bool{}
	for _, neighbor := range neighbors {
		if coordinateKey(neighbor) == coordinateKey(cell) {
			continue
		}
		if direction, ok := directionFrom(cell, neighbor); ok {
			seen[direction] = true
		}
	}
	ordered := []Direction{}
	for _, direction := range []Direction{DirectionNorth, DirectionEast, DirectionSouth, DirectionWest} {
		if seen[direction] {
			ordered = append(ordered, direction)
		}
	}
	return ordered, nil
}

func straightAxis(directions []Direction) (InfrastructureAxis, bool) {
	seen := map[Direction]bool{}
	for _, direction := range directions {
		seen[direction] = true
	}
	if len(seen) != 2 {
		return "", false
	}
	if seen[DirectionEast] && seen[DirectionWest] {
		return AxisHorizontal, true
	}
	if seen[DirectionNorth] && seen[DirectionSouth] {
		return AxisVertical, true
	}
	return "", false
}

func landMode(mode TransportMode) bool { return mode == ModeRoad || mode == ModeRail }

// ProjectInfrastructure separates logical route identity from physical cell
// occupancy. Shared occupancy is accepted only for an explicit two-layer,
// perpendicular competitor crossing; it never implies route connectivity.
func ProjectInfrastructure(routes []RouteRecord, crossings []CompetitorCrossingRecord, cellModeInputs ...[]CellModeRecord) (InfrastructureIndex, error) {
	index := InfrastructureIndex{}
	routeByID := map[string]RouteRecord{}
	for _, route := range routes {
		if err := ValidateRouteRecord(route); err != nil {
			return nil, err
		}
		if _, exists := routeByID[route.ID]; exists {
			return nil, errors.New("Transport route identities must be unique")
		}
		routeByID[route.ID] = route
	}
	cellModes := []CellModeRecord{}
	if len(cellModeInputs) > 1 {
		return nil, errors.New("Transport cell mode records are invalid")
	}
	if len(cellModeInputs) == 1 {
		cellModes = cellModeInputs[0]
	}
	modeByRouteCell := map[string]TransportMode{}
	for _, cellMode := range cellModes {
		route, exists := routeByID[cellMode.RouteID]
		key := cellMode.RouteID + "@" + coordinateKey(cellMode.Cell)
		occupies := false
		if exists {
			for _, cell := range route.Cells {
				if coordinateKey(cell) == coordinateKey(cellMode.Cell) {
					occupies = true
				}
			}
		}
		if !exists || modeByRouteCell[key] != "" || route.Mode == ModeShipping ||
			(cellMode.Mode != ModeRoad && cellMode.Mode != ModeRail) || !occupies {
			return nil, errors.New("Transport cell mode record is invalid")
		}
		modeByRouteCell[key] = cellMode.Mode
	}
	for _, route := range routes {
		for _, cell := range route.Cells {
			directions, err := RouteCellDirections(route, cell)
			if err != nil {
				return nil, err
			}
			key := coordinateKey(cell)
			mode := route.Mode
			if override := modeByRouteCell[route.ID+"@"+key]; override != "" {
				mode = override
			}
			index[key] = append(index[key], PhysicalInfrastructureLayer{
				RouteID: route.ID, OwnerID: route.OwnerID, Mode: mode,
				Directions: directions, CrossingRole: CrossingNone,
			})
		}
	}

	crossingIDs := map[string]bool{}
	crossingCells := map[string]bool{}
	for _, crossing := range crossings {
		key := coordinateKey(crossing.Cell)
		if crossing.ID == "" || crossingIDs[crossing.ID] || crossingCells[key] ||
			crossing.UnderRouteID == "" || crossing.OverRouteID == "" ||
			crossing.UnderRouteID == crossing.OverRouteID {
			return nil, errors.New("Transport competitor crossing identity is invalid")
		}
		layers := index[key]
		underIndex, overIndex := -1, -1
		for layerIndex, layer := range layers {
			if layer.RouteID == crossing.UnderRouteID {
				underIndex = layerIndex
			}
			if layer.RouteID == crossing.OverRouteID {
				overIndex = layerIndex
			}
		}
		if len(layers) != 2 || underIndex < 0 || overIndex < 0 {
			return nil, errors.New("Transport crossing must account for exactly two infrastructure layers")
		}
		competitorLandCrossing := landMode(layers[underIndex].Mode) && landMode(layers[overIndex].Mode) &&
			layers[underIndex].OwnerID != layers[overIndex].OwnerID
		bridgeOverShipping := layers[underIndex].Mode == ModeShipping && landMode(layers[overIndex].Mode)
		if !competitorLandCrossing && !bridgeOverShipping {
			return nil, errors.New("Transport crossing must layer competing land routes or a land bridge over shipping")
		}
		underAxis, underStraight := straightAxis(layers[underIndex].Directions)
		overAxis, overStraight := straightAxis(layers[overIndex].Directions)
		if competitorLandCrossing && crossing.OverAxis != nil {
			return nil, errors.New("Transport crossing axis declaration is invalid")
		}
		if bridgeOverShipping {
			if crossing.OverAxis == nil || (overStraight && overAxis != *crossing.OverAxis) {
				return nil, errors.New("Transport crossing axis declaration is invalid")
			}
			overAxis = *crossing.OverAxis
			overStraight = true
		}
		if !underStraight || !overStraight || underAxis == overAxis {
			return nil, errors.New("Transport crossing layers must be straight and perpendicular")
		}
		layers[underIndex].CrossingRole = CrossingUnder
		layers[overIndex].CrossingRole = CrossingOver
		index[key] = layers
		crossingIDs[crossing.ID] = true
		crossingCells[key] = true
	}
	for key, layers := range index {
		if len(layers) > 1 && !crossingCells[key] {
			return nil, errors.New("Transport routes may share a board cell only through an explicit competitor crossing")
		}
		if len(layers) > 2 {
			return nil, errors.New("a Transport board cell supports at most two infrastructure layers")
		}
	}
	return index, nil
}
