import assert from "node:assert/strict";
import test from "node:test";

import {
  hashAgentCode,
  normalizeAgentCode,
  verifyAgentCode,
} from "../lib/agent-codes.ts";

test("normalizes field agent codes consistently", () => {
  assert.equal(normalizeAgentCode("  ab 12-cd  "), "AB12-CD");
  assert.equal(normalizeAgentCode(null), "");
});

test("hashes and verifies field agent codes without storing plaintext", async () => {
  const encoded = await hashAgentCode(" EEG 42 ");
  assert.match(encoded, /^pbkdf2\$60000\$/);
  assert.doesNotMatch(encoded, /EEG42/);
  assert.equal(await verifyAgentCode("eeg42", encoded), true);
  assert.equal(await verifyAgentCode("EEG43", encoded), false);
});

test("rejects malformed or unsafe hashes", async () => {
  assert.equal(await verifyAgentCode("EEG42", "sha256$60000$salt$hash"), false);
  assert.equal(await verifyAgentCode("EEG42", "pbkdf2$999$salt$hash"), false);
  assert.equal(await verifyAgentCode("EEG42", "pbkdf2$999999$salt$hash"), false);
  assert.equal(await verifyAgentCode("EEG42", "pbkdf2$60000$!$!"), false);
});
