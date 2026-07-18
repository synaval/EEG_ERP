import { env } from "cloudflare:workers";

const runtime = () => env as unknown as Record<string, string | undefined>;

function hex(bytes: ArrayBuffer) {
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function signature(body: string) {
  const secret = runtime().WAVE_SIGNING_SECRET;
  if (!secret) return null;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(timestamp + body));
  return `t=${timestamp},v1=${hex(digest)}`;
}

export async function waveFetch(path: string, init: RequestInit = {}) {
  const apiKey = runtime().WAVE_API_KEY;
  if (!apiKey) throw new Error("WAVE_SETUP_REQUIRED");
  const body = typeof init.body === "string" ? init.body : "";
  const waveSignature = await signature(body);
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${apiKey}`);
  if (body) headers.set("Content-Type", "application/json");
  if (waveSignature) headers.set("Wave-Signature", waveSignature);
  return fetch(`https://api.wave.com${path}`, { ...init, headers });
}
