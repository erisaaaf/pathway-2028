import { XMLParser } from "fast-xml-parser";

export interface FeedEntry {
  title: string;
  link: string;
  summary: string;
  publishedAt: string | null;
  guid: string | null;
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", textNodeName: "#text" });

function text(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (typeof v === "object" && "#text" in (v as Record<string, unknown>)) return String((v as Record<string, unknown>)["#text"]);
  return "";
}

function asArray<T>(v: T | T[] | undefined): T[] {
  return v == null ? [] : Array.isArray(v) ? v : [v];
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function toIso(d: string): string | null {
  const t = Date.parse(d);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

/** Parse RSS 2.0 or Atom 1.0 into normalized entries. Throws on non-feed input. */
export function parseFeed(xml: string): FeedEntry[] {
  const doc = parser.parse(xml) as Record<string, any>;
  if (doc.rss?.channel) {
    return asArray(doc.rss.channel.item).map((it: any) => ({
      title: stripHtml(text(it.title)),
      link: text(it.link).trim(),
      summary: stripHtml(text(it.description) || text(it["content:encoded"])).slice(0, 2000),
      publishedAt: it.pubDate ? toIso(text(it.pubDate)) : null,
      guid: text(it.guid) || null,
    }));
  }
  if (doc.feed) {
    return asArray(doc.feed.entry).map((e: any) => {
      const links = asArray(e.link);
      const alt = links.find((l: any) => !l["@_rel"] || l["@_rel"] === "alternate") ?? links[0];
      return {
        title: stripHtml(text(e.title)),
        link: (alt?.["@_href"] ?? "").trim(),
        summary: stripHtml(text(e.summary) || text(e.content)).slice(0, 2000),
        publishedAt: e.updated ? toIso(text(e.updated)) : e.published ? toIso(text(e.published)) : null,
        guid: text(e.id) || null,
      };
    });
  }
  throw new Error("Not an RSS or Atom feed");
}

/**
 * HTML fallback: extract same-site links whose anchor text looks like an opportunity
 * announcement. Only used when a source has no API/feed and robots.txt permits access.
 */
export function extractHtmlListings(html: string, baseUrl: string, keywords: RegExp = DEFAULT_KEYWORDS): FeedEntry[] {
  const out: FeedEntry[] = [];
  const seen = new Set<string>();
  const re = /<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const base = new URL(baseUrl);
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const title = stripHtml(m[2] ?? "");
    if (title.length < 12 || title.length > 200 || !keywords.test(title)) continue;
    let link: URL;
    try {
      link = new URL(m[1] ?? "", base);
    } catch {
      continue;
    }
    if (link.hostname !== base.hostname) continue;
    if (seen.has(link.href)) continue;
    seen.add(link.href);
    out.push({ title, link: link.href, summary: "", publishedAt: null, guid: null });
  }
  return out;
}

const DEFAULT_KEYWORDS =
  /scholarship|fellowship|summer school|summer camp|exchange|internship|olympiad|competition|hackathon|programme|program|call for|bursa|stipend|camp|conference|youth|research/i;
