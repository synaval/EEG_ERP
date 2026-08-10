import assert from "node:assert/strict";
import test from "node:test";

import {
  flushOperations,
  queueOperation,
  queuedOperations,
} from "../lib/offline.ts";

function installBrowserMocks() {
  const values = new Map();
  globalThis.window = { dispatchEvent() {} };
  globalThis.CustomEvent = class CustomEvent {
    constructor(type, init) { this.type = type; this.detail = init?.detail; }
  };
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  };
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {},
  });
}

test("offline queue remains bounded to the 100 newest mutations", () => {
  installBrowserMocks();
  for (let index = 0; index < 105; index += 1) {
    queueOperation({ action: "createTask", index });
  }
  const queue = queuedOperations();
  assert.equal(queue.length, 100);
  assert.equal(queue[0].payload.index, 5);
  assert.equal(queue[99].payload.index, 104);
});

test("offline flush removes successful mutations and retains failed ones", async () => {
  installBrowserMocks();
  queueOperation({ action: "createTask", title: "succeeds" });
  queueOperation({ action: "createTask", title: "retry" });
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return new Response(null, { status: calls === 1 ? 201 : 503 });
  };

  assert.deepEqual(await flushOperations(), { synced: 1, pending: 1 });
  assert.equal(queuedOperations()[0].payload.title, "retry");
});
