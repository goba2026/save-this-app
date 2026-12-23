// Single-user password protection.
// - Off when APP_PASSWORD is not set (handy on your own computer).
// - Browsers log in once and get a signed cookie.
// - Apps like the iPhone Shortcut send a secret token in the Authorization header.

export const SESSION_COOKIE = "save_this_session";
export const SESSION_DAYS = 90;

const encoder = new TextEncoder();
let cachedKey: { secret: string; key: CryptoKey } | null = null;

export function isAuthEnabled(): boolean {
  return Boolean(process.env.APP_PASSWORD);
}

function signingSecret(): string {
  // AUTH_SECRET is recommended; falling back to the password keeps setup to one variable.
  return process.env.AUTH_SECRET || `pw:${process.env.APP_PASSWORD}`;
}

async function hmac(data: string): Promise<string> {
  const secret = signingSecret();
  if (cachedKey?.secret !== secret) {
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    cachedKey = { secret, key };
  }
  const sig = await crypto.subtle.sign("HMAC", cachedKey.key, encoder.encode(data));
  return Buffer.from(sig).toString("base64url");
}

/** Compares strings without leaking where they differ through timing. */
function safeEqual(a: string, b: string): boolean {
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < Math.max(ab.length, bb.length); i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

export function checkPassword(attempt: string): boolean {
  const password = process.env.APP_PASSWORD;
  return Boolean(password) && safeEqual(attempt, password!);
}

export async function createSessionValue(): Promise<string> {
  const expires = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  return `v1.${expires}.${await hmac(`session.${expires}`)}`;
}

export async function isValidSession(value: string | undefined): Promise<boolean> {
  const [version, expires, sig] = value?.split(".") ?? [];
  if (version !== "v1" || !expires || !sig || Number(expires) < Date.now()) return false;
  return safeEqual(sig, await hmac(`session.${expires}`));
}

/** The personal access token for the iPhone Shortcut and other apps. */
export async function getApiToken(): Promise<string> {
  return `st_${await hmac("api-token.v1")}`;
}

/** True if the request may access the library (always true when no password is set). */
export async function isAuthorized(request: Request): Promise<boolean> {
  if (!isAuthEnabled()) return true;

  const header = request.headers.get("authorization");
  if (header?.startsWith("Bearer ")) return safeEqual(header.slice(7).trim(), await getApiToken());

  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  return isValidSession(cookie);
}

/** For API routes: returns a 401 response if the request isn't allowed, otherwise null. */
export async function rejectUnauthorized(request: Request): Promise<Response | null> {
  return (await isAuthorized(request))
    ? null
    : Response.json({ error: "Not signed in" }, { status: 401 });
}
