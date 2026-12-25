import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { BROWSER_USER_AGENT } from "../ingest/metadata";
import { gatherPageDetails } from "../ingest/page-details";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** Stands in for the web: answers each kind of visitor with its own page, and records who asked. */
function fakeSite(pages: { browser: Response; preview: Response }) {
  const visits: string[] = [];
  globalThis.fetch = async (_input, init) => {
    const userAgent = new Headers(init?.headers).get("user-agent") ?? "";
    const visitor = userAgent === BROWSER_USER_AGENT ? "browser" : "preview";
    visits.push(visitor);
    return pages[visitor].clone();
  };
  return visits;
}

const html = (head: string) =>
  new Response(`<html><head>${head}</head><body></body></html>`, { headers: { "content-type": "text/html" } });
const refused = () => new Response("no", { status: 400 });

test("Instagram, Threads and Facebook are read once, as a link preview", async () => {
  for (const url of [
    "https://www.instagram.com/p/XYZ/",
    "https://www.threads.net/@someone/post/1",
    "https://www.facebook.com/someone/posts/1",
  ]) {
    const visits = fakeSite({
      browser: html("<title>Instagram</title>"),
      preview: html(`<meta property="og:title" content="Noodles downtown"><meta property="og:image" content="/a.jpg">`),
    });
    const page = await gatherPageDetails(url);
    assert.deepEqual(visits, ["preview"], url);
    assert.equal(page.title, "Noodles downtown");
    assert.equal(page.imageUrl, new URL("/a.jpg", url).href);
  }
});

test("a refused link preview falls back to the page a browser gets", async () => {
  const visits = fakeSite({
    browser: html("<title>Noodles downtown</title>"),
    preview: refused(),
  });
  const page = await gatherPageDetails("https://www.facebook.com/someone/posts/1");
  assert.deepEqual(visits, ["preview", "browser"]);
  assert.equal(page.title, "Noodles downtown");
});

test("when neither visit gives a real title, the browser page's other details are kept", async () => {
  for (const [url, name] of [
    ["https://www.instagram.com/p/XYZ/", "Instagram"],
    ["https://www.threads.net/@someone/post/1", "Threads"],
  ]) {
    const visits = fakeSite({
      browser: html(`<title>${name}</title><link rel="icon" href="/real-icon.png">`),
      preview: refused(),
    });
    const page = await gatherPageDetails(url);
    assert.deepEqual(visits, ["preview", "browser"]);
    assert.equal(page.title, null);
    assert.equal(page.faviconUrl, new URL("/real-icon.png", url).href);
  }
});

test("other sites are still read once, as a browser", async () => {
  const visits = fakeSite({ browser: html("<title>A page</title>"), preview: refused() });
  const page = await gatherPageDetails("https://example.com/a");
  assert.deepEqual(visits, ["browser"]);
  assert.equal(page.title, "A page");
});
