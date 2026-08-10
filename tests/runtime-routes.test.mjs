import assert from "node:assert/strict";
import test from "node:test";

const workerUrl = new URL("../dist/server/index.js", import.meta.url);
workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
const { default: worker } = await import(workerUrl.href);

const environment = {
  ASSETS: {
    fetch: async () => new Response("Not found", { status: 404 }),
  },
};

const context = {
  waitUntil() {},
  passThroughOnException() {},
};

function request(path, accept = "application/json") {
  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept } }),
    environment,
    context,
  );
}

test("anonymous users are redirected to ChatGPT sign-in before ERP rendering", async () => {
  const response = await request("/erp", "text/html");

  assert.equal(response.status, 307);
  assert.equal(
    response.headers.get("location"),
    "http://localhost/signin-with-chatgpt?return_to=%2Ferp",
  );
});

test("anonymous API requests cannot read private ERP data", async () => {
  const response = await request("/api/erp");

  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "Accès refusé" });
});

test("payment methods stay unavailable when merchant secrets are absent", async () => {
  const response = await request("/api/payments/methods");

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(
    body.methods.map(({ id, ready, gateway }) => ({ id, ready, gateway })),
    [
      { id: "wave", ready: false, gateway: undefined },
      { id: "flutterwave", ready: false, gateway: undefined },
      { id: "orange", ready: false, gateway: "flutterwave" },
    ],
  );
});
