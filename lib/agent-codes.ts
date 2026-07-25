const ITERATIONS = 60_000;

export function normalizeAgentCode(value: unknown) {
  return String(value ?? "").trim().replace(/\s+/g, "").toUpperCase();
}

function encode(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function decode(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function derive(code: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(code),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashAgentCode(rawCode: unknown) {
  const code = normalizeAgentCode(rawCode);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(code, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${encode(salt)}$${encode(hash)}`;
}

export async function verifyAgentCode(rawCode: unknown, encoded: string) {
  const code = normalizeAgentCode(rawCode);
  const [algorithm, iterationText, saltText, hashText] = encoded.split("$");
  if (algorithm !== "pbkdf2" || !iterationText || !saltText || !hashText)
    return false;
  const iterations = Number(iterationText);
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 250_000)
    return false;
  try {
    const expected = decode(hashText);
    const actual = await derive(code, decode(saltText), iterations);
    if (actual.length !== expected.length) return false;
    let difference = 0;
    for (let index = 0; index < actual.length; index += 1)
      difference |= actual[index] ^ expected[index];
    return difference === 0;
  } catch {
    return false;
  }
}
