// Local acceptance test: drives the running app (http://localhost:3000) against the LOCAL
// Supabase stack with two synthetic test accounts. Never point this at production.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const env = Object.fromEntries(readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]));
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(URL_)) throw new Error("Refusing to run: Supabase URL is not local");
const APP = "http://localhost:3000";
const admin = createClient(URL_, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };

async function ensureUser(email) {
  const password = "local-test-" + email.split("@")[0] + "-Pw1!";
  const { data: list } = await admin.auth.admin.listUsers();
  let u = list.users.find((x) => x.email === email);
  if (!u) u = (await admin.auth.admin.createUser({ email, password, email_confirm: true })).data.user;
  return { id: u.id, email, password };
}

async function session(user) {
  const jar = new Map();
  const sb = createServerClient(URL_, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach((c) => jar.set(c.name, c.value)) } });
  const { error } = await sb.auth.signInWithPassword({ email: user.email, password: user.password });
  if (error) throw error;
  const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  return async (path, { method = "GET", body, headers = {} } = {}) => {
    const res = await fetch(APP + path, { method, redirect: "manual", headers: { cookie, "content-type": "application/json", origin: APP, ...headers }, body: body ? JSON.stringify(body) : undefined });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, text };
  };
}

const A = await ensureUser("student-a@pathway.test");
const B = await ensureUser("student-b@pathway.test");
const a = await session(A);
const b = await session(B);

// ── Pages render for an authenticated user ──
for (const p of ["/dashboard", "/universities", "/scholarships", "/opportunities", "/saved", "/applications", "/roadmap", "/assistant", "/documents", "/notifications", "/settings/profile", "/settings/preferences", "/settings/notifications", "/settings/privacy", "/compare"]) {
  const r = await a(p);
  check(`page ${p}`, r.status === 200 && !/Application error|Internal Server Error/.test(r.text), `HTTP ${r.status}`);
}

// ── Profile: initialize with initial configuration, then edit ──
let r = await a("/api/v1/auth/profile/initialize", { method: "POST", body: { use_initial_configuration: true, display_name: "Test Student A" } });
check("profile initialize", r.status === 200 || r.json?.error?.code === "ALREADY_INITIALIZED", `HTTP ${r.status}`);
r = await a("/api/v1/profile");
const prof = r.json?.data?.profile;
check("profile defaults applied (XK, grade 11, fall 2028)", prof?.citizenship_codes?.includes("XK") && prof?.current_grade === 11 && prof?.target_year === 2028, JSON.stringify({ c: prof?.citizenship_codes, g: prof?.current_grade, y: prof?.target_year }));
const prefs = r.json?.data?.preferences;
check("timezone stored as Europe/Pristina", prefs?.timezone === "Europe/Pristina", prefs?.timezone);
const v1 = prof?.profile_version;
r = await a("/api/v1/profile", { method: "PUT", body: { school_name: "Test School" } });
check("profile edit + version bump", r.status === 200 && r.json?.data?.profile_version > v1, `v${v1}→v${r.json?.data?.profile_version}`);
r = await a("/api/v1/profile", { method: "PUT", body: { profile_version: 999 } });
check("profile rejects system fields", r.status === 400, `HTTP ${r.status}`);
r = await a("/api/v1/me/preferences", { method: "PATCH", body: { timezone: "Mars/Olympus" } });
check("invalid timezone rejected", r.status === 400, `HTTP ${r.status}`);
r = await a("/api/v1/profile/items", { method: "POST", body: { item_type: "project", title: "Python teaching tool (test entry)" } });
check("add profile item", r.status === 200, `HTTP ${r.status}`);

// ── Catalogue policies ──
r = await a("/api/v1/universities?page_size=50");
const unis = r.json?.data ?? [];
check("universities listed (seeded identities)", unis.length === 15, `${unis.length} found`);
check("no US universities", unis.every((u) => u.country_code !== "US"));
r = await a("/api/v1/opportunities");
check("opportunities endpoint works (empty catalogue expected)", r.status === 200, `HTTP ${r.status}, ${r.json?.data?.length} items`);
r = await a("/api/v1/scholarships?funding=full_ride");
check("scholarship filter works", r.status === 200, `HTTP ${r.status}`);
r = await a("/api/v1/opportunities?sort=drop");
check("unknown sort rejected", r.status === 400, `HTTP ${r.status}`);

// ── Saved items + applications ──
const uni = unis.find((u) => u.slug === "tu-graz") ?? unis[0];
r = await a("/api/v1/saved-items", { method: "POST", body: { item_type: "university", item_id: uni.id, category: "target" } });
check("save university with category", r.status === 200, `HTTP ${r.status}`);
r = await a("/api/v1/applications", { method: "POST", headers: { "Idempotency-Key": "acc-test-1" }, body: { application_name: "Acceptance test application", deadline_at: "2028-01-15" } });
const app = r.json?.data;
check("create application", r.status === 200 && app?.academic_year === "2027/28", `year ${app?.academic_year}`);
r = await a("/api/v1/applications", { method: "POST", headers: { "Idempotency-Key": "acc-test-1" }, body: { application_name: "Acceptance test application", deadline_at: "2028-01-15" } });
check("idempotent retry returns same application", r.json?.data?.id === app?.id);
r = await a(`/api/v1/applications/${app.id}/tasks`, { method: "POST", body: { title: "Write motivation letter", task_type: "essay", due_at: "2027-12-01" } });
const task = r.json?.data;
check("add task", r.status === 200);
r = await a(`/api/v1/applications/${app.id}/tasks/${task.id}`, { method: "PATCH", body: { status: "done" } });
check("complete task", r.status === 200 && r.json?.data?.completed_at);
r = await a(`/api/v1/applications/${app.id}`, { method: "PATCH", body: { status: "accepted" } });
check("invalid status transition refused", r.status === 409, `HTTP ${r.status}`);
r = await a(`/api/v1/applications/${app.id}`, { method: "PATCH", body: { status: "preparing" } });
check("valid status transition", r.status === 200);

// ── Cross-user isolation over HTTP ──
r = await b(`/api/v1/applications/${app.id}`);
check("B cannot read A's application", r.status === 404, `HTTP ${r.status}`);
r = await b(`/api/v1/applications/${app.id}`, { method: "PATCH", body: { notes: "hacked" } });
check("B cannot modify A's application", r.status === 404, `HTTP ${r.status}`);
r = await b(`/api/v1/applications/${app.id}/tasks`, { method: "POST", body: { title: "evil" } });
check("B cannot add task to A's application", r.status === 404, `HTTP ${r.status}`);
r = await b("/api/v1/saved-items");
check("B sees none of A's saved items", (r.json?.data ?? []).length === 0);

// ── Documents: signed upload → confirm → download → isolation → delete ──
const pdf = Buffer.from("%PDF-1.4\n% acceptance test file\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
r = await a("/api/v1/documents/upload-url", { method: "POST", body: { filename: "test-cv.pdf", mime_type: "application/pdf", file_size: pdf.length, document_type: "cv" } });
const up = r.json?.data;
check("signed upload URL issued under own folder", r.status === 200 && up?.path?.startsWith(A.id + "/"), up?.path?.split("/")[0] === A.id ? "folder = user id" : `HTTP ${r.status}`);
const anonSb = createClient(URL_, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const { error: upErr } = await anonSb.storage.from("documents").uploadToSignedUrl(up.path, up.token, pdf, { contentType: "application/pdf" });
check("upload to signed URL", !upErr, upErr?.message);
r = await a("/api/v1/documents/confirm", { method: "POST", body: { document_id: up.document_id } });
check("confirm (magic-byte check)", r.status === 200 && r.json?.data?.status === "ready", `HTTP ${r.status}`);
r = await a(`/api/v1/documents/${up.document_id}/download-url`);
const dl = r.json?.data?.url;
check("download URL (60 s)", r.status === 200 && r.json?.data?.expires_in === 60);
const file = dl ? await fetch(dl) : null;
check("signed URL serves the file", file?.status === 200);
r = await b(`/api/v1/documents/${up.document_id}/download-url`);
check("B cannot get A's download URL", r.status === 404, `HTTP ${r.status}`);
const pub = await fetch(`${URL_}/storage/v1/object/public/documents/${up.path}`);
check("no public access to the object", pub.status >= 400, `HTTP ${pub.status}`);
// disguised executable
const exe = Buffer.from("MZ\x90\x00 not really a pdf");
r = await a("/api/v1/documents/upload-url", { method: "POST", body: { filename: "evil.pdf", mime_type: "application/pdf", file_size: exe.length, document_type: "other" } });
await anonSb.storage.from("documents").uploadToSignedUrl(r.json.data.path, r.json.data.token, exe, { contentType: "application/pdf" });
r = await a("/api/v1/documents/confirm", { method: "POST", body: { document_id: r.json.data.document_id } });
check("disguised file rejected and removed", r.status === 422, `HTTP ${r.status}`);
r = await a(`/api/v1/documents/${up.document_id}`, { method: "DELETE" });
check("delete document", r.status === 204, `HTTP ${r.status}`);

// ── Roadmap ──
r = await a("/api/v1/roadmap/suggestions");
const sug = r.json?.data ?? [];
check("roadmap suggestions derived from intake", sug.some((s) => s.key === "enroll" && s.targetDate === "2028-09-01"), `${sug.length} suggestions`);
r = await a("/api/v1/roadmap/milestones", { method: "POST", body: { title: sug[0].title, phase: sug[0].phase, target_date: sug[0].targetDate, suggestion_key: sug[0].key, status: "planned" } });
check("accept suggestion", r.status === 200);

// ── Weekly recap preview + notifications ──
r = await a("/api/v1/reports/weekly/preview", { method: "POST", body: { send_test: true } });
check("digest preview + test send (console email)", r.status === 200 && r.json?.data?.summary?.period, `HTTP ${r.status} ${r.json?.error?.message ?? ""}`);
r = await a("/api/v1/notifications");
check("notifications endpoint", r.status === 200);

// ── Eligibility endpoint on a real (seeded) record type ──
r = await a("/api/v1/eligibility/evaluate", { method: "POST", body: { item_type: "university", item_id: uni.id } });
check("eligibility evaluate responds", r.status === 200 && r.json?.data?.outcome === "insufficient_data", `outcome ${r.json?.data?.outcome}`);

// ── Security boundaries over HTTP ──
let unauth = await fetch(APP + "/api/v1/me");
check("unauthenticated API → 401", unauth.status === 401, `HTTP ${unauth.status}`);
unauth = await fetch(APP + "/api/internal/cron/hourly");
check("cron without secret → 401", unauth.status === 401, `HTTP ${unauth.status}`);
const cron = await fetch(APP + "/api/internal/cron/hourly", { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
check("cron with secret → 200", cron.status === 200, `HTTP ${cron.status}`);
r = await a("/api/v1/admin/sources");
check("student cannot use admin API", r.status === 403, `HTTP ${r.status}`);
r = await a("/api/v1/applications", { method: "POST", headers: { origin: "https://evil.example" }, body: { application_name: "csrf" } });
check("cross-origin POST rejected", r.status === 403, `HTTP ${r.status}`);
r = await a("/api/v1/me/export");
check("data export", r.status === 200 && r.text.includes('"applications"'));

// ── Assistant (expected unavailable: no API key configured) ──
r = await a("/api/v1/assistant/conversations", { method: "POST", body: {} });
const conv = r.json?.data;
r = await a(`/api/v1/assistant/conversations/${conv.id}/messages`, { method: "POST", body: { content: "Hello" } });
check("assistant reports not configured (no key) cleanly", r.status === 503 && r.json?.error?.code === "ASSISTANT_UNAVAILABLE", `HTTP ${r.status}`);

const failed = results.filter((x) => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
