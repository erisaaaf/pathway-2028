import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { as, createDb, createUser } from "./harness";

const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";
let db: PGlite;
let appA: string;
let docA: string;
let convA: string;
let oppId: string;

beforeAll(async () => {
  db = await createDb();
  await createUser(db, A, "student-a@test.invalid");
  await createUser(db, B, "student-b@test.invalid");
  oppId = (await db.query<{ id: string }>(
    "insert into public.opportunities (title, provider_name, verification_status) values ('Fictional Camp','Test Org','needs_review') returning id",
  )).rows[0]!.id;
  await db.query("insert into public.opportunities (title, provider_name, verification_status) values ('Rejected Listing','Test Org','rejected')");

  await as(db, A, async (q) => {
    appA = (await q<{ id: string }>("insert into public.applications (user_id, application_name, opportunity_id) values ($1,'A app',$2) returning id", [A, oppId])).rows[0]!.id;
    docA = (await q<{ id: string }>(
      "insert into public.documents (user_id, storage_path, original_filename, display_name, mime_type, file_size) values ($1::uuid, $1::text || '/' || gen_random_uuid() || '.pdf', 'cv.pdf', 'CV', 'application/pdf', 1000) returning id",
      [A],
    )).rows[0]!.id;
    convA = (await q<{ id: string }>("insert into public.assistant_conversations (user_id) values ($1) returning id", [A])).rows[0]!.id;
    await q("insert into public.assistant_messages (conversation_id, role, content) values ($1,'user','private question')", [convA]);
    await q("insert into public.saved_items (user_id, opportunity_id, user_notes) values ($1,$2,'secret note')", [A, oppId]);
    await q("insert into public.application_tasks (application_id, title) values ($1,'Write essay')", [appA]);
    await q("insert into public.roadmap_milestones (user_id, title, phase) values ($1,'TOEFL','preparation')", [A]);
  });
  await db.query("insert into public.notifications (user_id, type, title, dedupe_key) values ($1,'weekly_recap','Recap','k1')", [A]);
});

describe("signup trigger", () => {
  it("creates private profile, preferences with Pristina/US-exclusion defaults, and student role", async () => {
    const r = await as(db, A, (q) => q<any>("select p.profile_visibility, u.timezone, u.excluded_university_countries, n.digest_day from student_profiles p join user_preferences u on u.user_id=p.id join notification_preferences n on n.user_id=p.id"));
    expect(r.rows).toEqual([{ profile_visibility: "private", timezone: "Europe/Pristina", excluded_university_countries: ["US"], digest_day: "sun" }]);
  });
});

describe("cross-user isolation (User B attacks User A)", () => {
  const privateTables = ["student_profiles", "user_preferences", "applications", "documents", "assistant_conversations", "assistant_messages", "saved_items", "application_tasks", "roadmap_milestones", "notifications"];
  for (const t of privateTables) {
    it(`B cannot read A's ${t}`, async () => {
      const r = await as(db, B, (q) => q<{ n: number }>(`select count(*)::int n from public.${t} where ${t === "student_profiles" ? "id" : t === "assistant_messages" ? "conversation_id" : t === "application_tasks" ? "application_id" : "user_id"} = $1`, [t === "assistant_messages" ? convA : t === "application_tasks" ? appA : A]));
      expect(r.rows[0]!.n).toBe(0);
    });
  }

  it("B cannot update or delete A's application", async () => {
    await as(db, B, async (q) => {
      const u = await q("update public.applications set notes='hacked' where id=$1", [appA]);
      const d = await q("delete from public.applications where id=$1", [appA]);
      expect(u.affectedRows).toBe(0);
      expect(d.affectedRows).toBe(0);
    });
    const r = await db.query<{ notes: string | null }>("select notes from public.applications where id=$1", [appA]);
    expect(r.rows[0]!.notes).toBeNull();
  });

  it("B cannot insert rows owned by A (forged user_id)", async () => {
    await expect(as(db, B, (q) => q("insert into public.saved_items (user_id, opportunity_id) values ($1,$2)", [A, oppId]))).rejects.toThrow(/row-level security/);
  });

  it("B cannot transfer ownership of their own row to A", async () => {
    await as(db, B, (q) => q("insert into public.roadmap_milestones (user_id, title, phase) values ($1,'B goal','preparation')", [B]));
    await expect(as(db, B, (q) => q("update public.roadmap_milestones set user_id=$1 where user_id=$2", [A, B]))).rejects.toThrow(/row-level security/);
  });

  it("B cannot attach a task to A's application (parent re-pointing)", async () => {
    await expect(as(db, B, (q) => q("insert into public.application_tasks (application_id, title) values ($1,'evil')", [appA]))).rejects.toThrow(/row-level security/);
    const appB = await as(db, B, async (q) => (await q<{ id: string }>("insert into public.applications (user_id, application_name) values ($1,'B app') returning id", [B])).rows[0]!.id);
    const taskB = await as(db, B, async (q) => (await q<{ id: string }>("insert into public.application_tasks (application_id, title) values ($1,'mine') returning id", [appB])).rows[0]!.id);
    await expect(as(db, B, (q) => q("update public.application_tasks set application_id=$1 where id=$2", [appA, taskB]))).rejects.toThrow(/row-level security/);
  });

  it("B cannot link A's document to B's application", async () => {
    const appB = await as(db, B, async (q) => (await q<{ id: string }>("insert into public.applications (user_id, application_name) values ($1,'B app 2') returning id", [B])).rows[0]!.id);
    await expect(as(db, B, (q) => q("insert into public.application_documents (application_id, document_id) values ($1,$2)", [appB, docA]))).rejects.toThrow(/row-level security/);
  });

  it("B cannot post messages into A's conversation; clients cannot forge assistant messages", async () => {
    await expect(as(db, B, (q) => q("insert into public.assistant_messages (conversation_id, role, content) values ($1,'user','x')", [convA]))).rejects.toThrow(/row-level security/);
    await expect(as(db, A, (q) => q("insert into public.assistant_messages (conversation_id, role, content) values ($1,'assistant','fake citation')", [convA]))).rejects.toThrow(/row-level security/);
  });

  it("document storage paths must sit under the owner's folder", async () => {
    await expect(
      as(db, B, (q) => q("insert into public.documents (user_id, storage_path, original_filename, display_name, mime_type, file_size) values ($1, $2, 'x.pdf','x','application/pdf',10)", [B, `${A}/stolen.pdf`])),
    ).rejects.toThrow(/check constraint/);
  });
});

describe("storage object policies", () => {
  it("users can only read and write objects in their own folder", async () => {
    await as(db, A, (q) => q("insert into storage.objects (bucket_id, name) values ('documents', $1)", [`${A}/file1.pdf`]));
    await expect(as(db, B, (q) => q("insert into storage.objects (bucket_id, name) values ('documents', $1)", [`${A}/planted.pdf`]))).rejects.toThrow(/row-level security/);
    const r = await as(db, B, (q) => q<{ n: number }>("select count(*)::int n from storage.objects"));
    expect(r.rows[0]!.n).toBe(0);
    const bucket = await db.query<{ public: boolean }>("select public from storage.buckets where id='documents'");
    expect(bucket.rows[0]!.public).toBe(false);
  });
});

describe("privilege boundaries", () => {
  it("unauthenticated users cannot read private data", async () => {
    const r = await as(db, null, (q) => q<{ n: number }>("select count(*)::int n from public.opportunities"));
    expect(r.rows[0]!.n).toBe(1); // public catalogue visible, rejected hidden
    await expect(as(db, null, (q) => q("select * from public.applications"))).rejects.toThrow(/permission denied/);
    await expect(as(db, null, (q) => q("select * from public.student_profiles"))).rejects.toThrow(/permission denied/);
  });

  it("students cannot grant themselves admin, write sources, change verification or read internal tables", async () => {
    await expect(as(db, A, (q) => q("insert into public.user_roles (user_id, role) values ($1,'admin')", [A]))).rejects.toThrow(/permission denied/);
    await expect(as(db, A, (q) => q("insert into public.sources (name, provider_name, domain, base_url, source_type) values ('x','x','x.org','https://x.org','other')"))).rejects.toThrow(/permission denied/);
    await expect(as(db, A, (q) => q("update public.opportunities set verification_status='verified'"))).rejects.toThrow(/permission denied/);
    await expect(as(db, A, (q) => q("insert into public.verification_records (item_kind, item_id, status, method, policy) values ('opportunity',$1,'verified','manual','x')", [oppId]))).rejects.toThrow(/permission denied/);
    await expect(as(db, A, (q) => q("select * from public.jobs"))).rejects.toThrow(/permission denied/);
    await expect(as(db, A, (q) => q("select raw_payload from public.source_evidence"))).rejects.toThrow(/permission denied/);
    const runs = await as(db, A, (q) => q<{ n: number }>("select count(*)::int n from public.ingestion_runs"));
    expect(runs.rows[0]!.n).toBe(0);
  });

  it("clients cannot set system-managed profile columns or write eligibility results", async () => {
    await expect(as(db, A, (q) => q("update public.student_profiles set profile_version = 999 where id=$1", [A]))).rejects.toThrow(/permission denied/);
    await expect(as(db, A, (q) => q("insert into public.eligibility_evaluations (user_id, item_kind, item_id, outcome, rules, explanation, profile_version, engine_version) values ($1,'opportunity',$2,'eligible','[]','x',1,'x')", [A, oppId]))).rejects.toThrow(/permission denied/);
  });

  it("owner can edit own profile and the version bumps", async () => {
    await as(db, A, (q) => q("update public.student_profiles set current_grade = 11, citizenship_codes = '{XK}' where id=$1", [A]));
    const r = await as(db, A, (q) => q<{ profile_version: number; current_grade: number }>("select profile_version, current_grade from public.student_profiles"));
    expect(r.rows[0]).toEqual({ profile_version: 2, current_grade: 11 });
  });

  it("notification dedupe key is unique per user", async () => {
    await expect(db.query("insert into public.notifications (user_id, type, title, dedupe_key) values ($1,'weekly_recap','Recap','k1')", [A])).rejects.toThrow(/duplicate key/);
  });

  it("weekly report is unique per user and period", async () => {
    const ins = "insert into public.weekly_reports (user_id, period_key, week_start, week_end, template_version, summary) values ($1,'2026-11-22:v1','2026-11-16','2026-11-22','v1','{}')";
    await db.query(ins, [A]);
    await expect(db.query(ins, [A])).rejects.toThrow(/duplicate key/);
  });

  it("rate limiter and job claiming work", async () => {
    const hits = [];
    for (let i = 0; i < 4; i++) hits.push((await db.query<{ ok: boolean }>("select public.rate_limit_hit('t:1', 3, 60) ok")).rows[0]!.ok);
    expect(hits).toEqual([true, true, true, false]);
    await db.query("insert into public.jobs (kind, idempotency_key) values ('x','once')");
    await expect(db.query("insert into public.jobs (kind, idempotency_key) values ('x','once')")).rejects.toThrow(/duplicate key/);
    const claimed = await db.query("select * from public.claim_jobs(10)");
    expect(claimed.rows).toHaveLength(1);
    expect((await db.query("select * from public.claim_jobs(10)")).rows).toHaveLength(0);
  });
});
