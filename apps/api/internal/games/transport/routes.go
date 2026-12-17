package transport

import (
	"errors"
	"fmt"
	"sort"
)

type Direction string
type TransportMode string
type EndpointKind string
type RouteStatus string

const (
	DirectionNorth   Direction     = "north"
	DirectionEast    Direction     = "east"
	DirectionSouth   Direction     = "south"
	DirectionWest    Direction     = "west"
	ModeRoad         TransportMode = "road"
	ModeRail         TransportMode = "rail"
	ModeShipping     TransportMode = "shipping"
	EndpointTown     EndpointKind  = "town"
	EndpointDC       EndpointKind  = "dc"
	RouteUnfinished  RouteStatus   = "unfinished"
	RouteOperational RouteStatus   = "operational"
	RouteFragment    RouteStatus   = "fragment"
)

type Coordinate struct {
	X int `json:"x"`
	Y int `json:"y"`
}
type RouteEndpoint struct {
	Kind EndpointKind `json:"kind"`
	ID   string       `json:"id"`
	X    int          `json:"x"`
	Y    int          `json:"y"`
}
type RouteRecord struct {
	ID                   string         `json:"id"`
	OwnerID              string         `json:"ownerId"`
	Mode                 TransportMode  `json:"mode"`
	CreatedSequence      int64          `json:"createdSequence"`
	ParentRouteID        string         `json:"parentRouteId,omitempty"`
	AbsorbedRouteIDs     []string       `json:"absorbedRouteIds"`
	Origin               *RouteEndpoint `json:"origin"`
	Destination          *RouteEndpoint `json:"destination"`
	OriginConnectionCell *Coordinate    `json:"originConnectionCell"`
	Cells                []Coordinate   `json:"cells"`
	Status               RouteStatus    `json:"status"`
	AssetValuePercent    int            `json:"assetValuePercent"`
}

func coordinateKey(cell Coordinate) string { return fmt.Sprintf("%d,%d", cell.X, cell.Y) }

func LegalEndpointPair(origin, destination RouteEndpoint) bool {
	return origin.ID != destination.ID && (origin.Kind == EndpointTown || destination.Kind == EndpointTown)
}

func ValidateInfrastructureConnections(kind string, directions []Direction, modes []TransportMode) error {
	if len(directions) == 0 || len(directions) != len(modes) {
		return errors.New("every Transport connection needs a direction and mode")
	}
	seenDirections := map[Direction]bool{}
	seenModes := map[TransportMode]bool{}
	for index, direction := range directions {
		if direction != DirectionNorth && direction != DirectionEast && direction != DirectionSouth && direction != DirectionWest {
			return errors.New("Transport connections must be orthogonal")
		}
		if seenDirections[direction] {
			return errors.New("Transport connections must use unique directions")
		}
		seenDirections[direction] = true
		mode := modes[index]
		if mode != ModeRoad && mode != ModeRail && mode != ModeShipping {
			return errors.New("Transport connection mode is invalid")
		}
		seenModes[mode] = true
	}
	maximum := 4
	if kind == "ordinary" {
		maximum = 2
	}
	if kind != "ordinary" && kind != "town" && kind != "dc" {
		return errors.New("Transport infrastructure kind is invalid")
	}
	if len(directions) > maximum {
		return fmt.Errorf("Transport %s infrastructure exceeds its connection limit", kind)
	}
	if kind == "ordinary" && len(seenModes) > 1 {
		return errors.New("road and rail may meet or branch only at a town or distribution center")
	}
	return nil
}

func ChooseConnection(candidateRouteIDs []string, selectedRouteID string) (string, error) {
	candidates := make([]string, 0, len(candidateRouteIDs))
	seen := map[string]bool{}
	for _, id := range candidateRouteIDs {
		if id != "" && !seen[id] {
			seen[id] = true
			candidates = append(candidates, id)
		}
	}
	if len(candidates) == 0 {
		return "", errors.New("this placement has no eligible Transport connection")
	}
	if len(candidates) == 1 {
		if selectedRouteID != "" && selectedRouteID != candidates[0] {
			return "", errors.New("selected Transport connection is not eligible")
		}
		return candidates[0], nil
	}
	if selectedRouteID == "" {
		return "", errors.New("choose the intended Transport connection before placing this tile")
	}
	if !seen[selectedRouteID] {
		return "", errors.New("selected Transport connection is not eligible")
	}
	return selectedRouteID, nil
}

func connectedCoordinates(cells []Coordinate) bool {
	if len(cells) == 0 {
		return false
	}
	remaining := map[string]Coordinate{}
	for _, cell := range cells {
		key := coordinateKey(cell)
		if _, exists := remaining[key]; exists {
			return false
		}
		remaining[key] = cell
	}
	queue := []Coordinate{cells[0]}
	delete(remaining, coordinateKey(cells[0]))
	for len(queue) > 0 {
		cell := queue[0]
		queue = queue[1:]
		for _, neighbor := range []Coordinate{{cell.X - 1, cell.Y}, {cell.X + 1, cell.Y}, {cell.X, cell.Y - 1}, {cell.X, cell.Y + 1}} {
			key := coordinateKey(neighbor)
			if next, ok := remaining[key]; ok {
				delete(remaining, key)
				queue = append(queue, next)
			}
		}
	}
	return len(remaining) == 0
}

func ValidateRouteRecord(route RouteRecord) error {
	if route.ID == "" || route.OwnerID == "" || route.CreatedSequence < 0 || !connectedCoordinates(route.Cells) {
		return errors.New("Transport route record is invalid")
	}
	if route.Mode != ModeRoad && route.Mode != ModeRail && route.Mode != ModeShipping {
		return errors.New("Transport route record is invalid")
	}
	if route.Status == RouteFragment {
		if route.AssetValuePercent != 50 || route.Origin != nil || route.Destination != nil || route.OriginConnectionCell != nil {
			return errors.New("Transport fragment is invalid")
		}
		return nil
	}
	if route.AssetValuePercent != 100 || route.Origin == nil || route.OriginConnectionCell == nil {
		return errors.New("Transport route record is invalid")
	}
	foundOrigin := false
	for _, cell := range route.Cells {
		if coordinateKey(cell) == coordinateKey(*route.OriginConnectionCell) {
			foundOrigin = true
		}
	}
	if !foundOrigin {
		return errors.New("Transport route origin connection must belong to the route")
	}
	if route.Status == RouteOperational {
		if route.Destination == nil || !LegalEndpointPair(*route.Origin, *route.Destination) {
			return errors.New("Transport operational route endpoints are invalid")
		}
	} else if route.Status != RouteUnfinished || route.Destination != nil {
		return errors.New("Transport route status is invalid")
	}
	return nil
}

func MergeUnfinishedRoutes(routes []RouteRecord) (RouteRecord, []string, error) {
	if len(routes) < 2 {
		return RouteRecord{}, nil, errors.New("merging Transport paths requires at least two routes")
	}
	ordered := append([]RouteRecord(nil), routes...)
	sort.Slice(ordered, func(i, j int) bool {
		if ordered[i].CreatedSequence == ordered[j].CreatedSequence {
			return ordered[i].ID < ordered[j].ID
		}
		return ordered[i].CreatedSequence < ordered[j].CreatedSequence
	})
	owner, mode := ordered[0].OwnerID, ordered[0].Mode
	for _, route := range ordered {
		if err := ValidateRouteRecord(route); err != nil {
			return RouteRecord{}, nil, err
		}
		if route.OwnerID != owner || route.Mode != mode || route.Status != RouteUnfinished {
			return RouteRecord{}, nil, errors.New("only same-owner unfinished paths of one mode may merge directly")
		}
	}
	survivor := ordered[0]
	seenCells := map[string]bool{}
	for _, cell := range survivor.Cells {
		seenCells[coordinateKey(cell)] = true
	}
	seenIDs := map[string]bool{}
	for _, id := range survivor.AbsorbedRouteIDs {
		seenIDs[id] = true
	}
	absorbed := []string{}
	for _, route := range ordered[1:] {
		absorbed = append(absorbed, route.ID)
		for _, id := range append([]string{route.ID}, route.AbsorbedRouteIDs...) {
			if !seenIDs[id] {
				seenIDs[id] = true
				survivor.AbsorbedRouteIDs = append(survivor.AbsorbedRouteIDs, id)
			}
		}
		for _, cell := range route.Cells {
			if !seenCells[coordinateKey(cell)] {
				seenCells[coordinateKey(cell)] = true
				survivor.Cells = append(survivor.Cells, cell)
			}
		}
	}
	if err := ValidateRouteRecord(survivor); err != nil {
		return RouteRecord{}, nil, err
	}
	return survivor, absorbed, nil
}

func SeverRoute(route RouteRecord, components [][]Coordinate) (RouteRecord, []RouteRecord, error) {
	if err := ValidateRouteRecord(route); err != nil {
		return RouteRecord{}, nil, err
	}
	if route.Status == RouteFragment || route.OriginConnectionCell == nil || len(components) < 2 {
		return RouteRecord{}, nil, errors.New("Transport severing requires valid disconnected components")
	}
	originalKeys := map[string]bool{}
	for _, cell := range route.Cells {
		originalKeys[coordinateKey(cell)] = true
	}
	seen := map[string]bool{}
	originIndex := -1
	for index, component := range components {
		if !connectedCoordinates(component) {
			return RouteRecord{}, nil, errors.New("Transport severing component is invalid")
		}
		for _, cell := range component {
			key := coordinateKey(cell)
			if !originalKeys[key] || seen[key] {
				return RouteRecord{}, nil, errors.New("Transport severing components must partition the route")
			}
			seen[key] = true
			if key == coordinateKey(*route.OriginConnectionCell) {
				originIndex = index
			}
		}
	}
	if len(seen) != len(originalKeys) || originIndex < 0 {
		return RouteRecord{}, nil, errors.New("Transport severing components must preserve the origin")
	}
	original := route
	original.Cells = append([]Coordinate(nil), components[originIndex]...)
	original.Destination = nil
	original.Status = RouteUnfinished
	fragments := []RouteRecord{}
	for index, component := range components {
		if index == originIndex {
			continue
		}
		fragments = append(fragments, RouteRecord{ID: fmt.Sprintf("%s:fragment:%d", route.ID, index+1), OwnerID: route.OwnerID, Mode: route.Mode, CreatedSequence: route.CreatedSequence, ParentRouteID: route.ID, AbsorbedRouteIDs: []string{}, Cells: append([]Coordinate(nil), component...), Status: RouteFragment, AssetValuePercent: 50})
	}
	if err := ValidateRouteRecord(original); err != nil {
		return RouteRecord{}, nil, err
	}
	for _, fragment := range fragments {
		if err := ValidateRouteRecord(fragment); err != nil {
			return RouteRecord{}, nil, err
		}
	}
	return original, fragments, nil
}
