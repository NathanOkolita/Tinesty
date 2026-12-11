import assert from "node:assert/strict";
import test from "node:test";
import {
  createSecureCredentialRepository,
  InvalidNativeCredentialError,
  NATIVE_REFRESH_CREDENTIAL_KEY,
  NativeCredentialStorageUnavailableError,
  parseNativeRefreshCredential,
  type SecureCredentialAdapter,
} from "./secureCredentials.ts";

const validCredential = {
  version: 1 as const,
  refreshToken: "opaque-refresh-token",
  expiresAt: "2027-01-10T12:00:00.000Z",
};

function memoryAdapter(events: string[] = []) {
  const values = new Map<string, string>();
  const adapter: SecureCredentialAdapter = {
    initialize: async () => { events.push("initialize"); },
    getItem: async (key) => { events.push(`get:${key}`); return values.get(key) ?? null; },
    setItem: async (key, value) => { events.push(`set:${key}`); values.set(key, value); },
    removeItem: async (key) => { events.push(`remove:${key}`); values.delete(key); },
  };
  return { adapter, values };
}

test("browser credential storage fails closed without invoking an adapter", async () => {
  const events: string[] = [];
  const { adapter } = memoryAdapter(events);
  const repository = createSecureCredentialRepository({ native: false, adapter });

  assert.equal(repository.isAvailable(), false);
  assert.equal(await repository.read(), null);
  await assert.rejects(repository.write(validCredential), NativeCredentialStorageUnavailableError);
  await assert.rejects(repository.remove(), NativeCredentialStorageUnavailableError);
  assert.deepEqual(events, []);
});

test("native credential storage initializes once and round trips one validated envelope", async () => {
  const events: string[] = [];
  const { adapter, values } = memoryAdapter(events);
  const repository = createSecureCredentialRepository({ native: true, adapter });

  await repository.write(validCredential);
  assert.deepEqual(await repository.read(), validCredential);
  assert.equal(values.size, 1);
  assert.equal(values.has(NATIVE_REFRESH_CREDENTIAL_KEY), true);
  assert.equal(events.filter((event) => event === "initialize").length, 1);
});

test("malformed native data is reported and not silently removed", async () => {
  const events: string[] = [];
  const { adapter, values } = memoryAdapter(events);
  values.set(NATIVE_REFRESH_CREDENTIAL_KEY, "not-json");
  const repository = createSecureCredentialRepository({ native: true, adapter });

  await assert.rejects(repository.read(), InvalidNativeCredentialError);
  assert.equal(values.get(NATIVE_REFRESH_CREDENTIAL_KEY), "not-json");
  assert.equal(events.some((event) => event.startsWith("remove:")), false);
});

test("credential validation rejects unknown fields and invalid expiration timestamps", () => {
  assert.throws(
    () => parseNativeRefreshCredential(JSON.stringify({ ...validCredential, playerId: "private" })),
    InvalidNativeCredentialError,
  );
  assert.throws(
    () => parseNativeRefreshCredential(JSON.stringify({ ...validCredential, expiresAt: "tomorrow" })),
    InvalidNativeCredentialError,
  );
});

test("removal targets only the versioned Tinesty refresh credential key", async () => {
  const events: string[] = [];
  const { adapter, values } = memoryAdapter(events);
  values.set(NATIVE_REFRESH_CREDENTIAL_KEY, JSON.stringify(validCredential));
  values.set("unrelated", "keep");
  const repository = createSecureCredentialRepository({ native: true, adapter });

  await repository.remove();
  assert.equal(values.has(NATIVE_REFRESH_CREDENTIAL_KEY), false);
  assert.equal(values.get("unrelated"), "keep");
  assert.deepEqual(events, ["initialize", `remove:${NATIVE_REFRESH_CREDENTIAL_KEY}`]);
});

test("native credential operations are serialized", async () => {
  const events: string[] = [];
  let releaseFirst!: () => void;
  const firstMayFinish = new Promise<void>((resolve) => { releaseFirst = resolve; });
  let writes = 0;
  const adapter: SecureCredentialAdapter = {
    initialize: async () => { events.push("initialize"); },
    getItem: async () => null,
    setItem: async () => {
      writes += 1;
      events.push(`start:${writes}`);
      if (writes === 1) await firstMayFinish;
      events.push(`finish:${writes}`);
    },
    removeItem: async () => undefined,
  };
  const repository = createSecureCredentialRepository({ native: true, adapter });

  const first = repository.write(validCredential);
  const second = repository.write({ ...validCredential, refreshToken: "second-token" });
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(events, ["initialize", "start:1"]);
  releaseFirst();
  await Promise.all([first, second]);
  assert.deepEqual(events, ["initialize", "start:1", "finish:1", "start:2", "finish:2"]);
});
