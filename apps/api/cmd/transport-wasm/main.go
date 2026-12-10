//go:build js && wasm

package main

import (
	"syscall/js"

	"github.com/nathanokolita/word-shuffle/apps/api/internal/games/transport"
)

func main() {
	invoke := js.FuncOf(func(_ js.Value, args []js.Value) any {
		if len(args) != 1 || args[0].Type() != js.TypeString {
			return `{"ok":false,"rejection":{"code":"invalid_request","message":"Expected one JSON string"}}`
		}
		return string(transport.InvokeJSON([]byte(args[0].String())))
	})
	js.Global().Set("tinestyTransportInvoke", invoke)
	select {}
}
