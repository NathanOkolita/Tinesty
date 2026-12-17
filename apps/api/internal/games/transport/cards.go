package transport

type ActionCardDefinition struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Variant string `json:"variant"`
	Copies  int    `json:"copies"`
}

var ActionCardDefinitions = []ActionCardDefinition{
	{ID: "rapid-construction-6", Name: "Rapid Construction", Variant: "6 placements", Copies: 4},
	{ID: "major-construction-9", Name: "Major Construction", Variant: "9 placements", Copies: 4},
	{ID: "railway-conversion", Name: "Railway Conversion", Variant: "Whole completed land route", Copies: 2},
	{ID: "construction-subsidy-1", Name: "Construction Subsidy", Variant: "1 turn", Copies: 2},
	{ID: "construction-subsidy-2", Name: "Construction Subsidy", Variant: "2 turns", Copies: 2},
	{ID: "construction-subsidy-3", Name: "Construction Subsidy", Variant: "3 turns", Copies: 2},
	{ID: "route-security-6", Name: "Route Security", Variant: "6 unprotected grid cells", Copies: 4},
	{ID: "route-security-9", Name: "Route Security", Variant: "9 unprotected grid cells", Copies: 4},
	{ID: "production-boom-1", Name: "Production Boom", Variant: "1 collection", Copies: 2},
	{ID: "production-boom-2", Name: "Production Boom", Variant: "2 collections", Copies: 2},
	{ID: "production-boom-3", Name: "Production Boom", Variant: "3 collections", Copies: 2},
	{ID: "hostile-takeover", Name: "Hostile Takeover", Variant: "Up to 9 grid cells", Copies: 2},
	{ID: "corporate-takeover", Name: "Corporate Takeover", Variant: "Up to 9 grid cells or one DC", Copies: 1},
	{ID: "production-restriction-1", Name: "Lawyer: Production Restriction", Variant: "1 collection", Copies: 1},
	{ID: "production-restriction-2", Name: "Lawyer: Production Restriction", Variant: "2 collections", Copies: 1},
	{ID: "production-restriction-3", Name: "Lawyer: Production Restriction", Variant: "3 collections", Copies: 1},
	{ID: "cease-and-desist-1", Name: "Lawyer: Cease and Desist", Variant: "1 turn", Copies: 1},
	{ID: "cease-and-desist-2", Name: "Lawyer: Cease and Desist", Variant: "2 turns", Copies: 1},
	{ID: "cease-and-desist-3", Name: "Lawyer: Cease and Desist", Variant: "3 turns", Copies: 1},
	{ID: "legal-protection-1", Name: "Lawyer: Legal Protection", Variant: "1 round", Copies: 2},
	{ID: "legal-protection-2", Name: "Lawyer: Legal Protection", Variant: "2 rounds", Copies: 2},
	{ID: "legal-protection-3", Name: "Lawyer: Legal Protection", Variant: "3 rounds", Copies: 2},
}
