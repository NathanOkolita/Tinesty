package transport

import "testing"

func endpoint(kind EndpointKind, id string, x, y int) *RouteEndpoint {
	return &RouteEndpoint{Kind: kind, ID: id, X: x, Y: y}
}
func unfinishedRoute(id string, sequence int64, cells []Coordinate) RouteRecord {
	origin := Coordinate{cells[0].X, cells[0].Y}
	return RouteRecord{ID: id, OwnerID: "player-1", Mode: ModeRoad, CreatedSequence: sequence, AbsorbedRouteIDs: []string{}, Origin: endpoint(EndpointTown, id+"-origin", cells[0].X-1, cells[0].Y), OriginConnectionCell: &origin, Cells: cells, Status: RouteUnfinished, AssetValuePercent: 100}
}

func TestApprovedEndpointAndConnectionRules(t *testing.T) {
	if !LegalEndpointPair(*endpoint(EndpointTown, "town", 0, 0), *endpoint(EndpointDC, "dc", 3, 0)) {
		t.Fatal("town to DC should be legal")
	}
	if LegalEndpointPair(*endpoint(EndpointDC, "a", 0, 0), *endpoint(EndpointDC, "b", 3, 0)) {
		t.Fatal("DC to DC should be illegal")
	}
	if err := ValidateInfrastructureConnections("ordinary", []Direction{DirectionEast, DirectionWest}, []TransportMode{ModeRoad, ModeRoad}); err != nil {
		t.Fatal(err)
	}
	if err := ValidateInfrastructureConnections("ordinary", []Direction{DirectionEast, DirectionWest}, []TransportMode{ModeRoad, ModeRail}); err == nil {
		t.Fatal("ordinary mixed-mode junction should fail")
	}
	if _, err := ChooseConnection([]string{"a", "b"}, ""); err == nil {
		t.Fatal("ambiguous connection should require a choice")
	}
	if selected, err := ChooseConnection([]string{"a", "b"}, "b"); err != nil || selected != "b" {
		t.Fatalf("unexpected connection result %q %v", selected, err)
	}
}

func TestMergeAndSeverPreserveApprovedIdentity(t *testing.T) {
	older := unfinishedRoute("route-old", 1, []Coordinate{{1, 1}, {2, 1}})
	newer := unfinishedRoute("route-new", 2, []Coordinate{{3, 1}, {4, 1}})
	merged, absorbed, err := MergeUnfinishedRoutes([]RouteRecord{newer, older})
	if err != nil {
		t.Fatal(err)
	}
	if merged.ID != "route-old" || len(absorbed) != 1 || absorbed[0] != "route-new" || len(merged.Cells) != 4 {
		t.Fatalf("unexpected merge %+v %+v", merged, absorbed)
	}
	merged.Status = RouteOperational
	merged.Destination = endpoint(EndpointTown, "destination", 5, 1)
	original, fragments, err := SeverRoute(merged, [][]Coordinate{{{1, 1}, {2, 1}}, {{3, 1}, {4, 1}}})
	if err != nil {
		t.Fatal(err)
	}
	if original.ID != "route-old" || original.Status != RouteUnfinished || len(fragments) != 1 || fragments[0].AssetValuePercent != 50 || fragments[0].ParentRouteID != "route-old" {
		t.Fatalf("unexpected sever result %+v %+v", original, fragments)
	}
}
