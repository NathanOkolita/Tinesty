package outbox

import (
	"testing"
	"time"
)

func TestRetryDelayIsBounded(t *testing.T) {
	if got := RetryDelay(1); got != 2*time.Second {
		t.Fatalf("first retry delay = %s", got)
	}
	if got := RetryDelay(100); got != 15*time.Minute {
		t.Fatalf("bounded retry delay = %s", got)
	}
}
