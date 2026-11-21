import { daysBetween } from "@/modules/shared/dates";
import type { FundingType, VerificationStatus } from "@/modules/shared/enums";

export interface DigestItem {
  id: string;
  kind: "opportunity" | "scholarship" | "program";
  title: string;
  provider: string;
  url: string; // official source URL
  deadline: string | null;
  verification: VerificationStatus;
  funding?: FundingType;
  firstSeenAt: string;
  score?: number;
}

export interface DigestChange {
  itemId: string;
  kind: DigestItem["kind"];
  title: string;
  field: string;
  oldValue: unknown;
  newValue: unknown;
  url: string;
  changedAt: string;
}

export interface DigestTask {
  id: string;
  title: string;
  dueAt: string;
  applicationName: string;
}

export interface DigestInput {
  periodStart: string; // ISO date (inclusive)
  periodEnd: string; // ISO date (local Sunday)
  newItems: DigestItem[];
  savedItems: DigestItem[];
  changes: DigestChange[];
  tasks: DigestTask[];
  profileGaps: string[];
  roadmap: { completed: number; total: number; nextMilestone: string | null };
  minScore: number;
}

export interface DigestSummary {
  period: { start: string; end: string };
  newOpportunities: DigestItem[];
  newScholarships: DigestItem[];
  newPrograms: DigestItem[];
  changes: DigestChange[];
  deadlines: { within7: DigestItem[]; within14: DigestItem[]; within30: DigestItem[] };
  tasksDue: DigestTask[];
  nextSteps: string[];
  roadmap: DigestInput["roadmap"];
  isEmpty: boolean;
}

/** Pure digest builder (Doc 10 §3). New records and changes are kept in separate sections. */
export function buildDigest(input: DigestInput): DigestSummary {
  const fresh = input.newItems.filter(
    (i) => i.verification !== "expired" && i.verification !== "rejected" && (i.score ?? 100) >= input.minScore,
  );
  const byScore = (a: DigestItem, b: DigestItem) => (b.score ?? 0) - (a.score ?? 0);
  const upcoming = [...input.savedItems, ...fresh].filter((i, idx, arr) => i.deadline && arr.findIndex((x) => x.id === i.id) === idx);
  const window = (lo: number, hi: number) =>
    upcoming
      .filter((i) => {
        const d = daysBetween(input.periodEnd, i.deadline!);
        return d >= lo && d <= hi;
      })
      .sort((a, b) => a.deadline!.localeCompare(b.deadline!));

  const nextSteps: string[] = [];
  const soonest = window(0, 14)[0];
  if (soonest) nextSteps.push(`Review "${soonest.title}" — deadline ${soonest.deadline}.`);
  if (input.profileGaps[0]) nextSteps.push(input.profileGaps[0]);
  if (input.roadmap.nextMilestone) nextSteps.push(`Next roadmap milestone: ${input.roadmap.nextMilestone}.`);

  const summary: DigestSummary = {
    period: { start: input.periodStart, end: input.periodEnd },
    newOpportunities: fresh.filter((i) => i.kind === "opportunity").sort(byScore).slice(0, 10),
    newScholarships: fresh.filter((i) => i.kind === "scholarship").sort(byScore).slice(0, 10),
    newPrograms: fresh.filter((i) => i.kind === "program").sort(byScore).slice(0, 10),
    changes: input.changes,
    deadlines: { within7: window(0, 7), within14: window(8, 14), within30: window(15, 30) },
    tasksDue: input.tasks.filter((t) => daysBetween(input.periodEnd, t.dueAt) <= 14).slice(0, 10),
    nextSteps: nextSteps.slice(0, 3),
    roadmap: input.roadmap,
    isEmpty: false,
  };
  summary.isEmpty =
    !summary.newOpportunities.length && !summary.newScholarships.length && !summary.newPrograms.length && !summary.changes.length && !upcoming.length && !summary.tasksDue.length;
  return summary;
}
