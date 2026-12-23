import { emptyMetadata, fetchMetadata, type PageMetadata } from "./metadata";
import { fetchOEmbed, isMapsShortLink, parseMapsUrl } from "./special-sites";

// Some sites (e.g. Instagram) only share page details with link-preview crawlers.
const PREVIEW_CRAWLER_USER_AGENT = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";
const CRAWLER_FRIENDLY = /(^|\.)(instagram\.com|threads\.net|facebook\.com)$/;

// Titles some sites return instead of the real one when they block regular fetching.
const GENERIC_TITLES = /^(instagram|tiktok.*|x|twitter|facebook|log ?in.*|sign ?in.*|just a moment.*|access denied|attention required.*)$/i;

function isUseful(page: PageMetadata) {
  return Boolean(page.title && !GENERIC_TITLES.test(page.title.trim()));
}

/** Collects everything we can learn about a link from the page, embed services and map links. */
export async function gatherPageDetails(url: string): Promise<PageMetadata> {
  const host = new URL(url).hostname.toLowerCase();
  const [fetched, oembed] = await Promise.all([fetchMetadata(url), fetchOEmbed(url)]);
  let page = fetched;

  if (!isUseful(page) && CRAWLER_FRIENDLY.test(host)) {
    const retry = await fetchMetadata(url, PREVIEW_CRAWLER_USER_AGENT);
    if (isUseful(retry)) page = retry;
  }
  if (!isUseful(page)) page = { ...page, title: null };

  if (oembed) {
    const postTitle = oembed.title ?? (oembed.authorName ? `Post by ${oembed.authorName}` : null);
    page = {
      ...page,
      title: postTitle ?? page.title,
      description: page.description ?? oembed.text,
      imageUrl: page.imageUrl ?? oembed.thumbnailUrl,
      siteName: page.siteName ?? oembed.providerName,
      facts: { ...page.facts, ...(oembed.authorName ? { author: oembed.authorName } : {}) },
    };
  }

  const finalUrl = page.finalUrl ?? url;
  const place = parseMapsUrl(finalUrl) ?? (isMapsShortLink(url) ? null : parseMapsUrl(url));
  if (place) {
    const facts: Record<string, string> = { ...page.facts, mapProvider: place.provider };
    if (place.lat !== null && place.lng !== null) {
      facts.latitude = String(place.lat);
      facts.longitude = String(place.lng);
    }
    page = {
      ...page,
      // Map pages' own titles are often generic ("Google Maps"); the place name is better.
      title: place.name ?? (page.title && !/^(google|apple) maps$/i.test(page.title) ? page.title : null),
      facts,
    };
  }
  return page;
}

export { emptyMetadata };
