import assert from "node:assert/strict";
import test from "node:test";

test("renders installable PWA metadata", async () => {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  const response = await worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );

  assert.equal(response.status, 200);
  assert.match(
    response.headers.get("content-type") ?? "",
    /^text\/html\b/i,
  );
  const html = await response.text();
  assert.match(html, /<link(?=[^>]*\brel=["']manifest["'])(?=[^>]*\bhref=["']\/manifest\.webmanifest["'])[^>]*>/i);
  assert.match(html, /<meta(?=[^>]*\bname=["']theme-color["'])(?=[^>]*\bcontent=["']#a72436["'])[^>]*>/i);
  assert.match(html, /<link(?=[^>]*\brel=["']apple-touch-icon["'])(?=[^>]*\bhref=["']\/assets\/eeg-terrain-192\.png["'])[^>]*>/i);
  assert.doesNotMatch(html, /\.vinext\/fonts\//i);
});
