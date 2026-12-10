package server

import "testing"

func TestCasualPostingTimeLimit(t *testing.T) {
	if casualPostingExpired("casual-1", casualPostLimitMS) {
		t.Fatal("exactly ten minutes should remain postable")
	}
	if !casualPostingExpired("casual-lightning-1", casualPostLimitMS+1) {
		t.Fatal("casual games over ten minutes must be rejected")
	}
	if casualPostingExpired("lightning-1", casualPostLimitMS+1) {
		t.Fatal("the casual limit must not apply to timed rules")
	}
}
