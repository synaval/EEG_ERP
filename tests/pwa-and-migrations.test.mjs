import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("PWA manifest provides an installable terrain application", async () => {
  const manifest = JSON.parse(await readFile(path.join(root, "public", "manifest.webmanifest"), "utf8"));
  assert.equal(manifest.start_url.startsWith("/erp"), true);
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.theme_color, "#a72436");
  assert.ok(manifest.icons.some((icon) => icon.sizes === "192x192"));
  assert.ok(manifest.icons.some((icon) => icon.sizes === "512x512" && icon.purpose === "maskable"));
  assert.ok(manifest.shortcuts.length >= 3);
});

test("service worker includes offline shell, API cache, cleanup and background sync", async () => {
  const source = await readFile(path.join(root, "public", "sw.js"), "utf8");
  for (const contract of [
    "offline.html",
    "manifest.webmanifest",
    "networkFirst",
    "navigationNetworkFirst",
    "eeg-offline-sync",
    "EEG_SYNC_REQUEST",
    "skipWaiting",
    "clients.claim",
  ]) assert.match(source, new RegExp(contract.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("service worker returns a valid 503 response for an uncached static resource offline", async () => {
  const source = await readFile(path.join(root, "public", "sw.js"), "utf8");
  const listeners = new Map();
  const cache = {
    match: async () => undefined,
    put: async () => undefined,
    keys: async () => [],
    addAll: async () => undefined,
  };
  const context = {
    URL,
    Response,
    fetch: async () => { throw new Error("offline"); },
    caches: {
      open: async () => cache,
      match: async () => undefined,
      keys: async () => [],
      delete: async () => true,
    },
    self: {
      location: { origin: "https://erp.test" },
      clients: { claim: async () => undefined, matchAll: async () => [] },
      skipWaiting: async () => undefined,
      addEventListener: (type, listener) => listeners.set(type, listener),
    },
  };
  vm.runInNewContext(source, context);
  let responsePromise;
  listeners.get("fetch")({
    request: {
      url: "https://erp.test/assets/uncached.png",
      method: "GET",
      mode: "no-cors",
      destination: "image",
    },
    respondWith: (response) => { responsePromise = Promise.resolve(response); },
  });
  const response = await responsePromise;
  assert.equal(response.status, 503);
  assert.equal(await response.text(), "Ressource indisponible hors ligne");
});

test("Drizzle migration journal and SQL files are complete and ordered", async () => {
  const drizzle = path.join(root, "drizzle");
  const journal = JSON.parse(await readFile(path.join(drizzle, "meta", "_journal.json"), "utf8"));
  const sqlFiles = (await readdir(drizzle)).filter((name) => /^\d{4}_.+\.sql$/.test(name)).sort();
  const journalFiles = journal.entries.map((entry) => `${entry.tag}.sql`);
  assert.deepEqual(sqlFiles, journalFiles);
  assert.ok(sqlFiles.length >= 22, "the migration history unexpectedly shrank");
  assert.deepEqual(journal.entries.map((entry) => entry.idx), journal.entries.map((_, index) => index));
  for (const file of sqlFiles) {
    const sql = await readFile(path.join(drizzle, file), "utf8");
    assert.ok(sql.trim().length > 20, `${file} is empty or truncated`);
  }
});
