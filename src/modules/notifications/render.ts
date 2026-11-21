import type { DigestSummary, DigestItem } from "./digest";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const L = {
  en: {
    subject: (n: number) => `Your Pathway 2028 weekly recap${n ? ` — ${n} new` : ""}`,
    title: "Your weekly recap", newOpp: "New opportunities", newSch: "New scholarships", newProg: "New programs", changes: "Changes to saved items",
    d7: "Deadlines in the next 7 days", d14: "Deadlines in 8–14 days", d30: "Deadlines in 15–30 days", tasks: "Tasks due soon", next: "Recommended next steps",
    roadmap: (d: number, t: number) => `Roadmap: ${d} of ${t} milestones done`, source: "Official source", details: "Details", unsubscribe: "Unsubscribe from weekly recaps",
    unverified: "unverified", empty: "A quiet week — no new matches or upcoming deadlines.", deadline: "Deadline", changed: (f: string, a: unknown, b: unknown) => `${f}: ${a ?? "—"} → ${b ?? "—"}`,
  },
  sq: {
    subject: (n: number) => `Përmbledhja javore Pathway 2028${n ? ` — ${n} të reja` : ""}`,
    title: "Përmbledhja jote javore", newOpp: "Mundësi të reja", newSch: "Bursa të reja", newProg: "Programe të reja", changes: "Ndryshime te të ruajturat",
    d7: "Afatet në 7 ditët e ardhshme", d14: "Afatet për 8–14 ditë", d30: "Afatet për 15–30 ditë", tasks: "Detyra që afrohen", next: "Hapat e rekomanduar",
    roadmap: (d: number, t: number) => `Plani: ${d} nga ${t} hapa të kryer`, source: "Burimi zyrtar", details: "Detajet", unsubscribe: "Çregjistrohu nga përmbledhjet javore",
    unverified: "e paverifikuar", empty: "Javë e qetë — asnjë përputhje e re apo afat i afërt.", deadline: "Afati", changed: (f: string, a: unknown, b: unknown) => `${f}: ${a ?? "—"} → ${b ?? "—"}`,
  },
};

const PATH: Record<DigestItem["kind"], string> = { opportunity: "/opportunities", scholarship: "/scholarships", program: "/programs" };

export function renderDigestEmail(s: DigestSummary, lang: "en" | "sq", appUrl: string, unsubscribeUrl: string) {
  const l = L[lang];
  const newCount = s.newOpportunities.length + s.newScholarships.length + s.newPrograms.length;
  const itemHtml = (i: DigestItem) =>
    `<li style="margin:0 0 10px"><a href="${esc(appUrl + PATH[i.kind] + "/" + i.id)}" style="color:#2459B8;font-weight:600">${esc(i.title)}</a>` +
    ` <span style="color:#5B6678">— ${esc(i.provider)}${i.deadline ? ` · ${l.deadline}: ${esc(i.deadline)}` : ""}${i.verification !== "verified" ? ` · ${l.unverified}` : ""}</span>` +
    `<br><a href="${esc(i.url)}" style="color:#5B6678;font-size:12px">${l.source}</a></li>`;
  const section = (title: string, items: DigestItem[]) => (items.length ? `<h2 style="font-size:16px;color:#10213F;margin:24px 0 8px">${title}</h2><ul style="padding-left:18px;margin:0">${items.map(itemHtml).join("")}</ul>` : "");
  const html = `<!doctype html><html lang="${lang}"><body style="margin:0;background:#F7F8FA;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1B2433">
<div style="max-width:600px;margin:0 auto;padding:24px 16px"><div style="background:#fff;border:1px solid #E3E7EE;border-radius:14px;padding:24px">
<p style="margin:0;color:#2F6FDE;font-weight:700">Pathway 2028</p><h1 style="font-size:22px;color:#10213F;margin:4px 0 4px">${l.title}</h1>
<p style="margin:0;color:#5B6678;font-size:13px">${esc(s.period.start)} – ${esc(s.period.end)}</p>
${s.isEmpty ? `<p>${l.empty}</p>` : ""}
${section(l.newOpp, s.newOpportunities)}${section(l.newSch, s.newScholarships)}${section(l.newProg, s.newPrograms)}
${s.changes.length ? `<h2 style="font-size:16px;color:#10213F;margin:24px 0 8px">${l.changes}</h2><ul style="padding-left:18px">${s.changes.map((c) => `<li><a href="${esc(appUrl + PATH[c.kind] + "/" + c.itemId)}">${esc(c.title)}</a> — ${esc(l.changed(c.field, c.oldValue, c.newValue))}</li>`).join("")}</ul>` : ""}
${section(l.d7, s.deadlines.within7)}${section(l.d14, s.deadlines.within14)}${section(l.d30, s.deadlines.within30)}
${s.tasksDue.length ? `<h2 style="font-size:16px;color:#10213F;margin:24px 0 8px">${l.tasks}</h2><ul style="padding-left:18px">${s.tasksDue.map((t) => `<li>${esc(t.title)} — ${esc(t.applicationName)} (${esc(t.dueAt)})</li>`).join("")}</ul>` : ""}
${s.nextSteps.length ? `<h2 style="font-size:16px;color:#10213F;margin:24px 0 8px">${l.next}</h2><ol style="padding-left:18px">${s.nextSteps.map((n) => `<li>${esc(n)}</li>`).join("")}</ol>` : ""}
<p style="color:#5B6678;font-size:13px;margin-top:24px">${esc(l.roadmap(s.roadmap.completed, s.roadmap.total))}</p>
</div><p style="text-align:center;font-size:12px;color:#8A93A3;margin-top:16px"><a href="${esc(unsubscribeUrl)}" style="color:#8A93A3">${l.unsubscribe}</a></p></div></body></html>`;
  const lines = [l.title, `${s.period.start} – ${s.period.end}`, ""];
  for (const [title, items] of [[l.newOpp, s.newOpportunities], [l.newSch, s.newScholarships], [l.d7, s.deadlines.within7]] as const) {
    if (items.length) lines.push(title, ...items.map((i) => `- ${i.title} (${i.provider}) ${appUrl}${PATH[i.kind]}/${i.id}`), "");
  }
  lines.push(...s.nextSteps.map((n) => `* ${n}`), "", `${l.unsubscribe}: ${unsubscribeUrl}`);
  // Subject carries no sensitive profile details (Doc 10 §7).
  return { subject: l.subject(newCount), html, text: lines.join("\n") };
}
