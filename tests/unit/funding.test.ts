import { describe, expect, it } from "vitest";
import { classifyFunding, type CoverageLine } from "@/modules/funding/classify";

const full = (component: CoverageLine["component"]): CoverageLine => ({ component, coverage: "full" });
const none = (component: CoverageLine["component"]): CoverageLine => ({ component, coverage: "not_covered" });

describe("funding classification", () => {
  it("full ride requires tuition + accommodation + living costs + fees", () => {
    const r = classifyFunding([full("tuition"), full("mandatory_fees"), full("accommodation"), { component: "living_stipend", coverage: "fixed_amount", value: 934, currency: "EUR" }, full("insurance")]);
    expect(r.type).toBe("full_ride");
  });

  it("scholarship that covers tuition but not accommodation is full tuition, never full ride", () => {
    const r = classifyFunding([full("tuition"), full("mandatory_fees"), none("accommodation"), full("meals")]);
    expect(r.type).toBe("full_tuition");
    expect(r.flags).toContain("living_costs_not_covered");
    expect(r.notCovered).toContain("accommodation");
  });

  it("tuition-only with living costs unknown is full tuition, flagged unknown", () => {
    const r = classifyFunding([full("tuition")]);
    expect(r.type).toBe("full_tuition");
    expect(r.flags).toContain("living_costs_unknown");
    expect(r.unknown).toEqual(expect.arrayContaining(["accommodation", "meals", "living_stipend"]));
  });

  it("unknown mandatory fees block a full-ride label", () => {
    const r = classifyFunding([full("tuition"), full("accommodation"), full("meals")]);
    expect(r.type).toBe("full_tuition");
    expect(r.flags).toContain("fees_unknown_blocks_full_ride");
  });

  it("partial tuition percentage is partial", () => {
    expect(classifyFunding([{ component: "tuition", coverage: "percentage", value: 50 }]).type).toBe("partial");
    expect(classifyFunding([{ component: "tuition", coverage: "percentage", value: 100 }]).type).toBe("full_tuition");
  });

  it("no evidence is unknown; stipend without tuition is stipend_only", () => {
    expect(classifyFunding([]).type).toBe("unknown");
    expect(classifyFunding([{ component: "tuition", coverage: "unknown" }]).type).toBe("unknown");
    expect(classifyFunding([none("tuition"), full("living_stipend")]).type).toBe("stipend_only");
  });
});
