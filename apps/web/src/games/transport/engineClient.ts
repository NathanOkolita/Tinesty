export type TransportEvent = {
  commandId: string;
  revision: number;
  type: "poc.advance";
  amount: number;
  randomValue: number;
};

export type TransportState = {
  schemaVersion: number;
  rulesVersion: string;
  revision: number;
  randomState: number;
  total: number;
  events: TransportEvent[];
};

type TransportRejection = {
  code: string;
  message: string;
};

type TransportResponse = {
  ok: boolean;
  state?: TransportState;
  rejection?: TransportRejection;
};

type GoRuntime = {
  importObject: WebAssembly.Imports;
  run(instance: WebAssembly.Instance): Promise<void>;
};

declare global {
  interface Window {
    Go?: new () => GoRuntime;
    tinestyTransportInvoke?: (request: string) => string;
  }
}

let enginePromise: Promise<TransportEngine> | null = null;

export type TransportEngine = {
  create(seed: number): TransportState;
  advance(state: TransportState, commandId: string, amount: number): TransportState;
};

function loadRuntimeScript(): Promise<void> {
  if (window.Go) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-transport-wasm-runtime="true"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Unable to load the Go WebAssembly runtime")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "/transport/wasm_exec.js";
    script.async = true;
    script.dataset.transportWasmRuntime = "true";
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => reject(new Error("Unable to load the Go WebAssembly runtime")), { once: true });
    document.head.appendChild(script);
  });
}

function invoke(request: unknown): TransportState {
  if (!window.tinestyTransportInvoke) {
    throw new Error("Transport engine is not ready");
  }
  const response = JSON.parse(window.tinestyTransportInvoke(JSON.stringify(request))) as TransportResponse;
  if (!response.ok || !response.state) {
    throw new Error(response.rejection?.message ?? "Transport engine rejected the request");
  }
  return response.state;
}

async function startEngine(): Promise<TransportEngine> {
  await loadRuntimeScript();
  if (!window.Go) throw new Error("Go WebAssembly runtime did not initialize");

  const runtime = new window.Go();
  const response = await fetch("/transport/transport-engine.wasm");
  if (!response.ok) throw new Error(`Unable to load Transport engine (${response.status})`);
  const bytes = await response.arrayBuffer();
  const instantiated = await WebAssembly.instantiate(bytes, runtime.importObject);
  void runtime.run(instantiated.instance);

  for (let attempt = 0; attempt < 100 && !window.tinestyTransportInvoke; attempt++) {
    await new Promise((resolve) => window.setTimeout(resolve, 10));
  }
  if (!window.tinestyTransportInvoke) throw new Error("Transport engine did not expose its command boundary");

  return {
    create(seed) {
      return invoke({ operation: "new", seed });
    },
    advance(state, commandId, amount) {
      return invoke({
        operation: "apply",
        state,
        command: {
          id: commandId,
          expectedRevision: state.revision,
          type: "poc.advance",
          amount,
        },
      });
    },
  };
}

export function loadTransportEngine(): Promise<TransportEngine> {
  if (!enginePromise) enginePromise = startEngine();
  return enginePromise;
}
