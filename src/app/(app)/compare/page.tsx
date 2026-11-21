import Link from "next/link";
import { pageContext } from "@/lib/page";
import { formatDate, formatMoney } from "@/lib/i18n";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { FundingBadge, VerificationBadge } from "@/components/trust";
import { classifyFunding } from "@/modules/funding/classify";

export const metadata = { title: "Compare" };
const COMPONENTS = ["tuition", "mandatory_fees", "accommodation", "meals", "living_stipend", "travel", "insurance", "books"] as const;

/** Side-by-side comparison of saved programs or scholarships. Cards on mobile, table on desktop. */
export default async function Compare({ searchParams }: { searchParams: Promise<{ type?: string; ids?: string }> }) {
  const { supabase, user, t, locale } = await pageContext();
  const sp = await searchParams;
  const type = sp.type === "program" ? "program" : "scholarship";
  const { data: saved } = await supabase.from("saved_items").select(type === "program" ? "program_id" : "scholarship_id").eq("user_id", user.id);
  const savedIds = (saved ?? []).map((s: any) => s[type === "program" ? "program_id" : "scholarship_id"]).filter(Boolean) as string[];
  const ids = (sp.ids?.split(",").filter((x) => /^[0-9a-f-]{36}$/i.test(x)) ?? savedIds).slice(0, 4);

  let rows: Array<{ id: string; title: string; href: string; cells: Record<string, React.ReactNode> }> = [];
  let labels: string[] = [];
  if (ids.length && type === "scholarship") {
    const { data } = await supabase.from("scholarships").select("*, scholarship_coverage(*)").in("id", ids);
    labels = [t.scholarships.coverage, ...COMPONENTS.map((c) => t.funding.components[c]), t.common.deadline, t.common.country, t.scholarships.level, t.verification.verified];
    rows = (data ?? []).map((s: any) => {
      const lines = (s.scholarship_coverage ?? []).map((c: any) => ({ component: c.component, coverage: c.coverage, value: c.coverage_value, currency: c.currency }));
      const cls = classifyFunding(lines);
      const cells: Record<string, React.ReactNode> = { [labels[0]!]: <FundingBadge type={cls.type} t={t} /> };
      COMPONENTS.forEach((c, i) => {
        const l = lines.find((x: any) => x.component === c);
        cells[labels[i + 1]!] = l ? `${t.funding.coverage[l.coverage as keyof typeof t.funding.coverage]}${l.coverage === "fixed_amount" ? ` ${formatMoney(l.value, l.currency, locale)}` : l.coverage === "percentage" ? ` ${l.value}%` : ""}` : t.funding.coverage.unknown;
      });
      cells[t.common.deadline] = s.deadline_at ? formatDate(s.deadline_at, locale) : t.common.notPublished;
      cells[t.common.country] = s.country_code ?? "—";
      cells[t.scholarships.level] = s.degree_level ?? "—";
      cells[t.verification.verified] = <VerificationBadge status={s.verification_status} t={t} />;
      return { id: s.id, title: s.title, href: `/scholarships/${s.id}`, cells };
    });
  } else if (ids.length) {
    const { data } = await supabase.from("academic_programs").select("*, universities(name, country_code), program_languages(*), program_components(*)").in("id", ids);
    labels = ["University", t.universities.englishTaught, t.universities.duration, t.universities.tuition, t.universities.semesterFee, t.universities.toefl, t.universities.combos, t.common.deadline, t.verification.verified];
    rows = (data ?? []).map((p: any) => ({
      id: p.id, title: p.title, href: `/programs/${p.id}`,
      cells: {
        University: `${p.universities?.name ?? ""} (${p.universities?.country_code ?? ""})`,
        [t.universities.englishTaught]: (p.program_languages ?? []).some((l: any) => l.language_code === "en" && l.confirmed) ? `✓ ${t.common.yes}` : `? ${t.common.unknown}`,
        [t.universities.duration]: p.duration_months ? `${p.duration_months} ${t.universities.months}` : t.common.unknown,
        [t.universities.tuition]: p.tuition_status === "unknown" ? t.common.unknown : `${formatMoney(p.tuition_amount, p.tuition_currency, locale)} / ${p.tuition_period}`,
        [t.universities.semesterFee]: p.semester_fee_amount != null ? formatMoney(p.semester_fee_amount, p.semester_fee_currency, locale) : t.common.unknown,
        [t.universities.toefl]: p.toefl_min_score ?? t.common.notPublished,
        [t.universities.combos]: (p.program_components ?? []).filter((c: any) => c.component_type !== "major").map((c: any) => `${c.component_type}: ${c.title} [${t.universities[c.availability as "formal"]}]`).join("; ") || t.universities.not_confirmed,
        [t.common.deadline]: p.deadline_at ? formatDate(p.deadline_at, locale) : t.common.notPublished,
        [t.verification.verified]: <VerificationBadge status={p.verification_status} t={t} />,
      },
    }));
  }

  return (
    <>
      <PageHeader title={type === "program" ? t.universities.compareTitle : t.scholarships.compareTitle} subtitle={t.universities.selectToCompare} actions={
        <div className="flex gap-2 text-sm">
          <Link href="/compare?type=scholarship" className={type === "scholarship" ? "font-semibold text-brand" : "text-ink-muted"}>{t.nav.scholarships}</Link>
          <Link href="/compare?type=program" className={type === "program" ? "font-semibold text-brand" : "text-ink-muted"}>{t.universities.programs}</Link>
        </div>} />
      {rows.length < 1 ? <EmptyState title={t.saved.empty} action={<Link href={type === "program" ? "/universities" : "/scholarships"} className="text-brand underline">{type === "program" ? t.nav.universities : t.nav.scholarships}</Link>} /> : (
        <>
          <div className="space-y-3 md:hidden">
            {rows.map((r) => (
              <Card key={r.id}><Link href={r.href} className="font-semibold text-navy-900">{r.title}</Link>
                <dl className="mt-2 space-y-1 text-sm">{labels.map((l) => <div key={l} className="flex justify-between gap-3"><dt className="text-ink-muted">{l}</dt><dd className="text-right">{r.cells[l]}</dd></div>)}</dl></Card>
            ))}
          </div>
          <div className="hidden overflow-x-auto rounded-card border border-paper-line bg-white md:block">
            <table className="w-full text-sm">
              <thead><tr><th scope="col" className="p-3 text-left text-xs text-ink-faint"><Badge>{rows.length}</Badge></th>{rows.map((r) => <th key={r.id} scope="col" className="p-3 text-left"><Link href={r.href} className="font-semibold text-navy-900 hover:underline">{r.title}</Link></th>)}</tr></thead>
              <tbody>{labels.map((l) => <tr key={l} className="border-t border-paper-line"><th scope="row" className="p-3 text-left font-medium text-ink-muted">{l}</th>{rows.map((r) => <td key={r.id} className="p-3 align-top">{r.cells[l]}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
