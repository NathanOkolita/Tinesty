package main

import "testing"

func TestNormalizePostgresURL(t *testing.T) {
	t.Parallel()
	got := normalizePostgresURL("postgresql://user:pass@db:5432/tinesty?schema=public&sslmode=disable")
	want := "postgresql://user:pass@db:5432/tinesty?sslmode=disable"
	if got != want {
		t.Fatalf("normalizePostgresURL() = %q, want %q", got, want)
	}
}
