import bcrypt from "bcryptjs";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function getSecret(): string {
  return Deno.env.get("JWT_SECRET") || Deno.env.get("USER_SESSION_SECRET") || "gymplan-default-dev-secret-change-in-prod";
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function signPayload(payloadB64: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64));
  return toBase64Url(new Uint8Array(sig));
}

export interface SessionPayload {
  accountId: number;
  profileId: number;
  loginSessionId: number;
}

export async function issueToken(session: SessionPayload): Promise<string> {
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(session)));
  const sig = await signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export async function verifyToken(token: string | null | undefined): Promise<SessionPayload | null> {
  if (!token || typeof token !== "string" || token.length > 2048) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, suppliedSig] = parts;
  const expectedSig = await signPayload(payloadB64);
  if (suppliedSig !== expectedSig) return null;
  try {
    const parsed = JSON.parse(decoder.decode(fromBase64Url(payloadB64)));
    if (
      Number.isSafeInteger(parsed.accountId) && parsed.accountId > 0 &&
      Number.isSafeInteger(parsed.profileId) && parsed.profileId > 0 &&
      Number.isSafeInteger(parsed.loginSessionId) && parsed.loginSessionId > 0
    ) {
      return parsed as SessionPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, 10);
}

export async function comparePassword(plain: string, stored: string): Promise<boolean> {
  if (!stored) return false;
  if (stored.startsWith("$2a$") || stored.startsWith("$2b$") || stored.startsWith("$2y$")) {
    return await bcrypt.compare(plain, stored);
  }
  return plain === stored;
}
