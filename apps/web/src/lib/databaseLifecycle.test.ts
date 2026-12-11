import assert from "node:assert/strict";
import test from "node:test";
import { OnDemandDatabase, type ManagedDatabaseConnection } from "./databaseLifecycle.ts";

function fakeConnection(events: string[]): ManagedDatabaseConnection {
  return {
    open: async () => { events.push("open"); },
    close: async () => { events.push("close"); },
    execute: async () => ({}),
    query: async () => ({}),
    run: async () => ({}),
    executeTransaction: async () => ({}),
  };
}

test("on-demand database opens, initializes, runs, and releases in order", async () => {
  const events: string[] = [];
  const connection = fakeConnection(events);
  const database = new OnDemandDatabase(
    {
      create: async () => { events.push("create"); return connection; },
      release: async (released) => { assert.equal(released, connection); await released.close(); events.push("release"); },
    },
    async () => { events.push("initialize"); },
  );

  const result = await database.run(async () => { events.push("operation"); return 42; });
  assert.equal(result, 42);
  assert.deepEqual(events, ["create", "open", "initialize", "operation", "close", "release"]);
});

test("on-demand database releases after caller failure", async () => {
  const events: string[] = [];
  const connection = fakeConnection(events);
  const database = new OnDemandDatabase(
    { create: async () => connection, release: async (released) => released.close() },
    async () => undefined,
  );

  await assert.rejects(database.run(async () => { throw new Error("failed work"); }), /failed work/);
  assert.deepEqual(events, ["open", "close"]);
});

test("on-demand database preserves the operation failure if cleanup also fails", async () => {
  const connection = fakeConnection([]);
  const database = new OnDemandDatabase(
    { create: async () => connection, release: async () => { throw new Error("cleanup failed"); } },
    async () => undefined,
  );

  await assert.rejects(database.run(async () => { throw new Error("operation failed"); }), /operation failed/);
});

test("on-demand database serializes concurrent operations", async () => {
  const events: string[] = [];
  let connectionNumber = 0;
  const database = new OnDemandDatabase(
    {
      create: async () => {
        connectionNumber += 1;
        const connection = fakeConnection(events);
        const number = connectionNumber;
        connection.open = async () => { events.push(`open:${number}`); };
        connection.close = async () => { events.push(`close:${number}`); };
        return connection;
      },
      release: async (connection) => connection.close(),
    },
    async () => undefined,
  );

  await Promise.all([
    database.run(async () => { events.push("work:1"); }),
    database.run(async () => { events.push("work:2"); }),
  ]);
  assert.deepEqual(events, ["open:1", "work:1", "close:1", "open:2", "work:2", "close:2"]);
});
