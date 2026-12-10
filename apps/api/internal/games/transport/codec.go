package transport

import (
	"encoding/json"
	"fmt"
)

type Request struct {
	Operation string   `json:"operation"`
	Seed      uint32   `json:"seed,omitempty"`
	State     *State   `json:"state,omitempty"`
	Command   *Command `json:"command,omitempty"`
}

type Response struct {
	OK        bool       `json:"ok"`
	State     *State     `json:"state,omitempty"`
	Rejection *Rejection `json:"rejection,omitempty"`
}

// InvokeJSON is the stable serialization boundary shared by WebAssembly and
// adapter tests. Malformed input is returned as a structured rejection.
func InvokeJSON(input []byte) []byte {
	var request Request
	if err := json.Unmarshal(input, &request); err != nil {
		return encodeResponse(Response{OK: false, Rejection: &Rejection{Code: "invalid_json", Message: err.Error()}})
	}

	var response Response
	switch request.Operation {
	case "new":
		state := New(request.Seed)
		response = Response{OK: true, State: &state}
	case "apply":
		if request.State == nil || request.Command == nil {
			response = Response{OK: false, Rejection: &Rejection{Code: "invalid_request", Message: "Apply requires state and command"}}
			break
		}
		result := Apply(*request.State, *request.Command)
		response = Response{OK: result.OK, State: result.State, Rejection: result.Rejection}
	default:
		response = Response{OK: false, Rejection: &Rejection{Code: "unknown_operation", Message: fmt.Sprintf("Unsupported operation %q", request.Operation)}}
	}
	return encodeResponse(response)
}

func encodeResponse(response Response) []byte {
	encoded, err := json.Marshal(response)
	if err != nil {
		return []byte(`{"ok":false,"rejection":{"code":"encoding_failure","message":"Unable to encode engine response"}}`)
	}
	return encoded
}
