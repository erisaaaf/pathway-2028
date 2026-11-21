import Link from "next/link";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { Button, inputClass } from "./ui";

export type FilterDef =
  | { name: string; label: string; type: "select"; options: Array<[string, string]> }
  | { name: string; label: string; type: "checkbox"; value: string }
  | { name: string; label: string; type: "number"; min?: number; max?: number };

/**
 * Server-rendered GET filter form: state lives in the URL (bookmarkable, preserved on back),
 * active filters render as removable chips (Doc 03 §7). Works without JavaScript.
 */
export function FilterBar({ basePath, params, filters, t, searchPlaceholder, sortOptions }: {
  basePath: string; params: Record<string, string | undefined>; filters: FilterDef[]; t: Dictionary; searchPlaceholder: string; sortOptions: Array<[string, string]>;
}) {
  const active = filters.filter((f) => params[f.name]);
  const without = (name: string) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== name && k !== "page") sp.set(k, v);
    const s = sp.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const labelOf = (f: FilterDef) => (f.type === "select" ? f.options.find(([v]) => v === params[f.name])?.[1] ?? params[f.name] : f.type === "number" ? `${f.label}: ${params[f.name]}` : f.label);
  return (
    <div className="mb-5">
      <form method="get" action={basePath} className="rounded-card border border-paper-line bg-white p-3 shadow-card" role="search">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="q" className="sr-only">{t.common.search}</label>
          <input id="q" name="q" defaultValue={params.q ?? ""} placeholder={searchPlaceholder} className={inputClass} />
          <label htmlFor="sort" className="sr-only">{t.common.sort}</label>
          <select id="sort" name="sort" defaultValue={params.sort ?? sortOptions[0]?.[0]} className={`${inputClass} sm:w-48`}>
            {sortOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <Button type="submit" className="sm:w-auto">{t.common.search}</Button>
        </div>
        <details className="mt-2 group" open={active.length > 0}>
          <summary className="cursor-pointer select-none py-1 text-sm font-medium text-brand">{t.common.filters}{active.length ? ` (${active.length})` : ""}</summary>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {filters.map((f) => (
              <div key={f.name} className="flex flex-col gap-1">
                {f.type === "checkbox" ? (
                  <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name={f.name} value={f.value} defaultChecked={params[f.name] === f.value} className="h-4 w-4" />{f.label}</label>
                ) : (
                  <>
                    <label htmlFor={`f-${f.name}`} className="text-xs font-medium text-ink-muted">{f.label}</label>
                    {f.type === "select" ? (
                      <select id={`f-${f.name}`} name={f.name} defaultValue={params[f.name] ?? ""} className={inputClass}>
                        <option value="">{t.common.all}</option>
                        {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    ) : (
                      <input id={`f-${f.name}`} name={f.name} type="number" min={f.min} max={f.max} defaultValue={params[f.name] ?? ""} className={inputClass} />
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        </details>
      </form>
      {active.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2" aria-label={t.common.filters}>
          {active.map((f) => (
            <Link key={f.name} href={without(f.name)} className="inline-flex min-h-8 items-center gap-1 rounded-full border border-brand/30 bg-brand-soft px-3 text-xs text-brand-dark hover:bg-brand/10" aria-label={`${t.common.remove} ${labelOf(f)}`}>
              {labelOf(f)} <span aria-hidden>×</span>
            </Link>
          ))}
          <Link href={basePath} className="text-xs text-ink-muted underline">{t.common.clearFilters}</Link>
        </div>
      )}
    </div>
  );
}

export function Pagination({ basePath, params, page, pageSize, total, t }: { basePath: string; params: Record<string, string | undefined>; page: number; pageSize: number; total: number; t: Dictionary }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    sp.set("page", String(p));
    return `${basePath}?${sp}`;
  };
  return (
    <nav aria-label="Pagination" className="mt-6 flex items-center justify-between text-sm">
      {page > 1 ? <Link href={href(page - 1)} className="text-brand">← {t.common.previous}</Link> : <span />}
      <span className="text-ink-muted">{t.common.page} {page} / {pages}</span>
      {page < pages ? <Link href={href(page + 1)} className="text-brand">{t.common.next} →</Link> : <span />}
    </nav>
  );
}
