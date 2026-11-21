import { describe, expect, it } from "vitest";
import { searchOpportunities, searchUniversities, opportunityFilters, universityFilters } from "@/modules/catalogue/search";

/** Recording stand-in for the PostgREST builder: captures every filter call. */
function recorder(rows: unknown[] = []) {
  const calls: Array<[string, unknown[]]> = [];
  const builder: any = new Proxy({}, {
    get(_t, prop: string) {
      if (prop === "then") return (resolve: (v: unknown) => void) => resolve({ data: rows, count: rows.length, error: null });
      return (...args: unknown[]) => { calls.push([prop, args]); return builder; };
    },
  });
  const client: any = { from: (table: string) => { calls.push(["from", [table]]); return builder; } };
  return { client, calls };
}

describe("geographic policy", () => {
  it("university discovery excludes the user's excluded countries (US by default)", async () => {
    const { client, calls } = recorder([]);
    await searchUniversities(client, universityFilters.parse({}), ["US"]);
    expect(calls).toContainEqual(["not", ["country_code", "in", "(US)"]]);
  });

  it("opportunity discovery stays worldwide: no country exclusion is applied", async () => {
    const { client, calls } = recorder([]);
    await searchOpportunities(client, opportunityFilters.parse({}), "2026-11-21");
    expect(calls.some(([m, a]) => m === "not" && a[0] === "country_code")).toBe(false);
  });

  it("filters are allow-listed: unknown sort keys are rejected before reaching the database", () => {
    expect(opportunityFilters.safeParse({ sort: "id;drop table" }).success).toBe(false);
    expect(universityFilters.safeParse({ country: "US' or 1=1" }).success).toBe(false);
  });
});
