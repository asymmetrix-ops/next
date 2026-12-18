/**
 * Signed contributor link tokens: `<companyId>.<expiryEpochSeconds>.<nonce>.<signature>`.
 * Created by the CMS when an outreach email is sent, verified here. Stateless:
 * both sides share CONTRIBUTOR_LINK_SECRET. Uses Web Crypto so it also runs in
 * middleware (edge runtime).
 */
export const CONTRIBUTOR_SESSION_COOKIE = "contributor_session";
/** Remembers links whose data was already sent (`<companyId>:<nonce>`, comma separated). */
export const CONTRIBUTOR_DONE_COOKIE = "contributor_done";
/** Header the middleware sets on contributor API requests (always overwritten). */
export const CONTRIBUTOR_COMPANY_HEADER = "x-contributor-company";

const encoder = new TextEncoder();

function toBase64Url(bytes: ArrayBuffer): string {
  let binary = "";
  new Uint8Array(bytes).forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sign(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return toBase64Url(await crypto.subtle.sign("HMAC", key, encoder.encode(data)));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Mints a link token (same format the CMS creates when it sends an outreach email).
 * Used by the "request a new link" form once the address has been checked.
 */
export async function signContributorToken(
  secret: string,
  companyId: number,
  ttlDays: number
): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + Math.round(ttlDays * 86400);
  const nonceBytes = crypto.getRandomValues(new Uint8Array(8));
  const nonce = Array.from(nonceBytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const payload = `${companyId}.${exp}.${nonce}`;
  return `${payload}.${await sign(secret, payload)}`;
}

export type ContributorSession = { companyId: number; expiresAt: number };

/** Returns the company the token is bound to, or null if invalid/expired. */
export async function verifyContributorToken(
  token: string | null | undefined,
  secret: string | undefined
): Promise<ContributorSession | null> {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [id, exp, nonce, signature] = parts;
  if (!/^\d+$/.test(id) || !/^\d+$/.test(exp) || !nonce) return null;
  const expected = await sign(secret, `${id}.${exp}.${nonce}`);
  if (!safeEqual(expected, signature)) return null;
  const expiresAt = Number(exp);
  if (expiresAt * 1000 < Date.now()) return null;
  return { companyId: Number(id), expiresAt };
}

/** Unsubscribe token `u.<base64url(email)>.<expiry>.<sig>`; returns the email, or null. */
export async function verifyUnsubscribeToken(
  token: string | null | undefined,
  secret: string | undefined
): Promise<string | null> {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "u") return null;
  const [, emailPart, exp, signature] = parts;
  if (!/^\d+$/.test(exp)) return null;
  const expected = await sign(secret, `u.${emailPart}.${exp}`);
  if (!safeEqual(expected, signature)) return null;
  if (Number(exp) * 1000 < Date.now()) return null;
  try {
    const padded = emailPart.replace(/-/g, "+").replace(/_/g, "/");
    const email = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
    return email.includes("@") ? email : null;
  } catch {
    return null;
  }
}
