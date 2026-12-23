import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { SESSION_COOKIE, createSessionValue, getApiToken, isAuthorized, isValidSession } from "../auth";

beforeEach(() => {
  process.env.APP_PASSWORD = "correct horse";
  process.env.AUTH_SECRET = "test-secret";
});

const req = (headers: Record<string, string> = {}) => new Request("http://x.test/api/items", { headers });

test("no password means no protection", async () => {
  delete process.env.APP_PASSWORD;
  assert.equal(await isAuthorized(req()), true);
});

test("requests without credentials are rejected", async () => {
  assert.equal(await isAuthorized(req()), false);
});

test("a valid session cookie is accepted; tampered or expired ones are not", async () => {
  const session = await createSessionValue();
  assert.equal(await isValidSession(session), true);
  assert.equal(await isAuthorized(req({ cookie: `other=1; ${SESSION_COOKIE}=${session}` })), true);

  const [v, expires, sig] = session.split(".");
  assert.equal(await isValidSession(`${v}.${Number(expires) + 1000}.${sig}`), false);
  assert.equal(await isValidSession(`${v}.${expires}.${sig.slice(0, -2)}xx`), false);
  assert.equal(await isValidSession("v1.1000.abc"), false);
  assert.equal(await isValidSession(undefined), false);
});

test("the API token works as a Bearer token; wrong tokens don't", async () => {
  const token = await getApiToken();
  assert.match(token, /^st_/);
  assert.equal(await isAuthorized(req({ authorization: `Bearer ${token}` })), true);
  assert.equal(await isAuthorized(req({ authorization: "Bearer st_wrong" })), false);
});

test("changing the secret invalidates sessions and tokens", async () => {
  const session = await createSessionValue();
  const token = await getApiToken();
  process.env.AUTH_SECRET = "rotated";
  assert.equal(await isValidSession(session), false);
  assert.notEqual(await getApiToken(), token);
});
