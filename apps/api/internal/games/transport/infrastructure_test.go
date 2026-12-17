package transport

import (
	"encoding/json"
	"os"
	"reflect"
	"testing"
)

func operationalRoute(id, owner string, mode TransportMode, cells []Coordinate, origin, destination Coordinate) RouteRecord {
	originConnection := cells[0]
	return RouteRecord{
		ID: id, OwnerID: owner, Mode: mode, CreatedSequence: 1,
		AbsorbedRouteIDs: []string{}, Cells: cells, OriginConnectionCell: &originConnection,
		Origin:      endpoint(EndpointTown, id+"-origin", origin.X, origin.Y),
		Destination: endpoint(EndpointTown, id+"-destination", destination.X, destination.Y),
		Status:      RouteOperational, AssetValuePercent: 100,
	}
}

func TestPhysicalInfrastructureProjectionAndExplicitCrossing(t *testing.T) {
	horizontal := operationalRoute("horizontal", "player-1", ModeRoad,
		[]Coordinate{{1, 2}, {2, 2}, {3, 2}}, Coordinate{0, 2}, Coordinate{4, 2})
	vertical := operationalRoute("vertical", "player-2", ModeRail,
		[]Coordinate{{2, 1}, {2, 2}, {2, 3}}, Coordinate{2, 0}, Coordinate{2, 4})
	directions, err := RouteCellDirections(horizontal, Coordinate{2, 2})
	if err != nil || len(directions) != 2 || directions[0] != DirectionEast || directions[1] != DirectionWest {
		t.Fatalf("unexpected directions %+v %v", directions, err)
	}
	if _, err := ProjectInfrastructure([]RouteRecord{horizontal, vertical}, nil); err == nil {
		t.Fatal("shared occupancy without an explicit crossing should fail")
	}
	index, err := ProjectInfrastructure([]RouteRecord{horizontal, vertical}, []CompetitorCrossingRecord{{
		ID: "crossing-1", Cell: Coordinate{2, 2}, UnderRouteID: "horizontal", OverRouteID: "vertical",
	}})
	if err != nil {
		t.Fatal(err)
	}
	layers := index["2,2"]
	if len(layers) != 2 || layers[0].CrossingRole != CrossingUnder || layers[1].CrossingRole != CrossingOver ||
		layers[0].RouteID == layers[1].RouteID {
		t.Fatalf("unexpected crossing layers %+v", layers)
	}
}

func TestPhysicalInfrastructureRejectsInvalidCrossingLayers(t *testing.T) {
	horizontal := operationalRoute("horizontal", "player-1", ModeRoad,
		[]Coordinate{{1, 2}, {2, 2}, {3, 2}}, Coordinate{0, 2}, Coordinate{4, 2})
	parallel := operationalRoute("parallel", "player-2", ModeRoad,
		[]Coordinate{{2, 2}, {3, 2}}, Coordinate{1, 2}, Coordinate{4, 2})
	crossing := CompetitorCrossingRecord{ID: "crossing-1", Cell: Coordinate{2, 2}, UnderRouteID: "horizontal", OverRouteID: "parallel"}
	if _, err := ProjectInfrastructure([]RouteRecord{horizontal, parallel}, []CompetitorCrossingRecord{crossing}); err == nil {
		t.Fatal("parallel layers should not form a crossing")
	}
	parallel.OwnerID = horizontal.OwnerID
	if _, err := ProjectInfrastructure([]RouteRecord{horizontal, parallel}, []CompetitorCrossingRecord{crossing}); err == nil {
		t.Fatal("same-owner layers should not form a competitor crossing")
	}
	if _, err := ProjectInfrastructure([]RouteRecord{horizontal}, []CompetitorCrossingRecord{crossing}); err == nil {
		t.Fatal("a phantom crossing should fail")
	}
}

func TestPhysicalInfrastructureAllowsDeclaredLandBridgeOverShipping(t *testing.T) {
	shipping := operationalRoute("shipping", "player-1", ModeShipping,
		[]Coordinate{{2, 1}, {2, 2}, {2, 3}}, Coordinate{2, 0}, Coordinate{2, 4})
	bridge := operationalRoute("bridge", "player-2", ModeRoad,
		[]Coordinate{{1, 2}, {2, 2}, {3, 2}}, Coordinate{0, 2}, Coordinate{4, 2})
	axis := AxisHorizontal
	index, err := ProjectInfrastructure([]RouteRecord{shipping, bridge}, []CompetitorCrossingRecord{{
		ID: "shipping-bridge", Cell: Coordinate{2, 2}, UnderRouteID: "shipping", OverRouteID: "bridge", OverAxis: &axis,
	}})
	if err != nil {
		t.Fatal(err)
	}
	layers := index["2,2"]
	if len(layers) != 2 || layers[0].Mode != ModeShipping || layers[0].CrossingRole != CrossingUnder || layers[1].CrossingRole != CrossingOver {
		t.Fatalf("unexpected shipping bridge layers %+v", layers)
	}
}

func TestPhysicalInfrastructureGolden(t *testing.T) {
	data, err := os.ReadFile("testdata/infrastructure_projection.json")
	if err != nil {
		t.Fatal(err)
	}
	var golden struct {
		Routes    []RouteRecord                            `json:"routes"`
		Crossings []CompetitorCrossingRecord               `json:"crossings"`
		Expected  map[string][]PhysicalInfrastructureLayer `json:"expected"`
	}
	if err := json.Unmarshal(data, &golden); err != nil {
		t.Fatal(err)
	}
	got, err := ProjectInfrastructure(golden.Routes, golden.Crossings)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(map[string][]PhysicalInfrastructureLayer(got), golden.Expected) {
		t.Fatalf("infrastructure projection mismatch: got %+v want %+v", got, golden.Expected)
	}
}

func TestPhysicalInfrastructureCellModeOverrides(t *testing.T) {
	horizontal := operationalRoute("horizontal", "player-1", ModeRoad,
		[]Coordinate{{1, 2}, {2, 2}, {3, 2}}, Coordinate{0, 2}, Coordinate{4, 2})
	index, err := ProjectInfrastructure([]RouteRecord{horizontal}, nil, []CellModeRecord{{
		RouteID: "horizontal", Cell: Coordinate{1, 2}, Mode: ModeRail,
	}})
	if err != nil {
		t.Fatal(err)
	}
	if index["1,2"][0].Mode != ModeRail || index["2,2"][0].Mode != ModeRoad {
		t.Fatalf("unexpected progressive modes %+v", index)
	}
	if _, err := ProjectInfrastructure([]RouteRecord{horizontal}, nil, []CellModeRecord{
		{RouteID: "horizontal", Cell: Coordinate{1, 2}, Mode: ModeRail},
		{RouteID: "horizontal", Cell: Coordinate{1, 2}, Mode: ModeRoad},
	}); err == nil {
		t.Fatal("duplicate cell mode overrides should fail")
	}
}
