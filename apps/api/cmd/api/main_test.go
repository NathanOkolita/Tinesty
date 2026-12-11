package main

import "testing"

func TestEnvBool(t *testing.T) {
	t.Setenv("TIN_TEST_BOOL", "false")
	if envBool("TIN_TEST_BOOL", true) {
		t.Fatal("envBool should parse false")
	}
	t.Setenv("TIN_TEST_BOOL", "invalid")
	if !envBool("TIN_TEST_BOOL", true) {
		t.Fatal("envBool should use fallback for invalid values")
	}
}
