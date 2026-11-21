/**
 * Minimal, standards-following robots.txt evaluator (RFC 9309): longest-match wins,
 * Allow beats Disallow on equal length, `*` wildcards and `$` anchors supported.
 * Used before every HTML fetch; API/RSS endpoints are also checked (conservative).
 */
export const USER_AGENT = "Pathway2028Bot/1.0 (+study-abroad discovery; respects robots.txt)";
const AGENT_TOKEN = "pathway2028bot";

interface Group {
  agents: string[];
  rules: Array<{ allow: boolean; pattern: string }>;
  crawlDelay?: number;
}

export function parseRobots(txt: string): Group[] {
  const groups: Group[] = [];
  let current: Group | null = null;
  let lastWasAgent = false;
  for (const rawLine of txt.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === "allow" || key === "disallow") {
      if (key === "disallow" && value === "") continue; // empty disallow = allow all
      current.rules.push({ allow: key === "allow", pattern: value });
    } else if (key === "crawl-delay") {
      const n = Number(value);
      if (Number.isFinite(n)) current.crawlDelay = n;
    }
  }
  return groups;
}

function patternToRegex(pattern: string): RegExp {
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .split("*")
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp("^" + body + (anchored ? "$" : ""));
}

export interface RobotsDecision {
  allowed: boolean;
  crawlDelaySeconds: number | null;
}

export function isAllowedByRobots(robotsTxt: string | null, url: string): RobotsDecision {
  if (robotsTxt == null) return { allowed: true, crawlDelaySeconds: null }; // 404 robots = allowed
  const groups = parseRobots(robotsTxt);
  const specific = groups.filter((g) => g.agents.some((a) => a !== "*" && AGENT_TOKEN.includes(a)));
  const applicable = specific.length ? specific : groups.filter((g) => g.agents.includes("*"));
  if (applicable.length === 0) return { allowed: true, crawlDelaySeconds: null };
  const u = new URL(url);
  const path = u.pathname + u.search;
  let best: { allow: boolean; len: number } | null = null;
  for (const g of applicable) {
    for (const r of g.rules) {
      if (patternToRegex(r.pattern).test(path)) {
        const len = r.pattern.length;
        if (!best || len > best.len || (len === best.len && r.allow)) best = { allow: r.allow, len };
      }
    }
  }
  const delay = applicable.find((g) => g.crawlDelay != null)?.crawlDelay ?? null;
  return { allowed: best ? best.allow : true, crawlDelaySeconds: delay };
}
