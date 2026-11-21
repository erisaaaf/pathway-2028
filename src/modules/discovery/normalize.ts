import { createHash } from "node:crypto";

const TRACKING_PARAMS = /^(utm_[a-z]+|fbclid|gclid|mc_cid|mc_eid|ref|ref_src|_hsenc|_hsmi)$/i;

/** Canonical URL used for dedupe: lowercase host, no www, no fragment, no tracking params, no trailing slash. */
export function canonicalizeUrl(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  url.protocol = "https:";
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  url.hash = "";
  url.port = "";
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
  const params = [...url.searchParams.entries()].filter(([k]) => !TRACKING_PARAMS.test(k)).sort(([a], [b]) => a.localeCompare(b));
  url.search = "";
  for (const [k, v] of params) url.searchParams.append(k, v);
  const out = url.toString();
  return url.pathname === "/" && !url.search ? out.replace(/\/$/, "") : out;
}

export function normalizeText(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&amp;/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

/**
 * Fingerprint = provider + title + cycle year. Including the cycle (deadline/start year)
 * prevents recurring annual programs from being merged across years (Doc 09 §5).
 */
export function fingerprint(provider: string, title: string, cycleDate: string | null): string {
  const year = cycleDate ? cycleDate.slice(0, 4) : "na";
  const cleanTitle = normalizeText(title).replace(/\b20\d{2}\b/g, "").replace(/\s+/g, " ").trim();
  return sha256(`${normalizeText(provider)}|${cleanTitle}|${year}`);
}

export function domainOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** True when `url` is on `domain` or one of its subdomains. */
export function isOnDomain(url: string, domain: string): boolean {
  const host = domainOf(url);
  if (!host) return false;
  const d = domain.toLowerCase().replace(/^www\./, "");
  return host === d || host.endsWith("." + d);
}
