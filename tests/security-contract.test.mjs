import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function filesBelow(directory, name = "route.ts") {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) return filesBelow(absolute, name);
    return entry.name === name ? [absolute] : [];
  }));
  return files.flat();
}

test("every private ERP route enforces session or device authentication", async () => {
  const directory = path.join(root, "app", "api", "erp");
  const routes = await filesBelow(directory);
  assert.ok(routes.length >= 20, "the protected route inventory unexpectedly shrank");

  for (const route of routes) {
    const source = await readFile(route, "utf8");
    const relative = path.relative(root, route);
    const sessionProtected = /getErpSession|canAccessEntity|getChatGPTUser/.test(source);
    const deviceProtected = relative.endsWith(path.join("gmao", "ingest", "route.ts")) &&
      /Authorization/.test(source) && /secretHash/.test(source) && /sha256/.test(source);
    assert.ok(sessionProtected || deviceProtected, `${relative} has no recognized authentication guard`);
  }
});

test("administrative CRM route remains restricted to super administrators", async () => {
  const source = await readFile(path.join(root, "app", "api", "crm", "route.ts"), "utf8");
  assert.match(source, /getErpSession/);
  assert.match(source, /session\?\.isSuperAdmin/);
  assert.match(source, /jsonError\([^)]+,\s*403\)/);
});

test("payment setup never embeds provider secrets in source", async () => {
  const files = await filesBelow(path.join(root, "app", "api", "payments"));
  for (const file of files) {
    const source = await readFile(file, "utf8");
    assert.doesNotMatch(source, /(?:sk|pk)_(?:live|test)_[A-Za-z0-9]{12,}/);
  }
  const wave = await readFile(path.join(root, "lib", "wave.ts"), "utf8");
  assert.match(wave, /WAVE_API_KEY/);
  assert.match(wave, /WAVE_SETUP_REQUIRED/);
});

test("offline ERP mutations are persisted and replayed idempotently", async () => {
  const schema = await readFile(path.join(root, "db", "schema.ts"), "utf8");
  const route = await readFile(path.join(root, "app", "api", "erp", "route.ts"), "utf8");
  assert.match(schema, /offlineOperationReceipts/);
  assert.match(schema, /offline_operation_receipts/);
  assert.match(route, /X-EEG-Offline-Id/);
  assert.match(route, /X-EEG-Offline-Replayed/);
  assert.match(route, /onConflictDoNothing/);
});
