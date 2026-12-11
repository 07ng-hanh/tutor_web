import type { PlanPhaseTemplate } from "@/lib/schemas/template";
import type { PlanPhaseRow } from "@/lib/types/database";

const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

export function getTodayIsoDateVN(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: VN_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "12";
  const day = parts.find((p) => p.type === "day")?.value ?? "14";
  return `${year}-${month}-${day}`;
}

export function formatIsoDateVN(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

export function formatShortRangeVN(startIso: string, endIso: string): string {
  const sMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(startIso);
  const eMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(endIso);
  if (!sMatch || !eMatch) return `${startIso} – ${endIso}`;
  return `${sMatch[3]}/${sMatch[2]}–${eMatch[3]}/${eMatch[2]}`;
}

export function deriveWeekNumber(
  sessionDate: string,
  studentStartDate: string
): number {
  const sTime = Date.parse(`${studentStartDate}T00:00:00Z`);
  const tTime = Date.parse(`${sessionDate}T00:00:00Z`);
  if (Number.isNaN(sTime) || Number.isNaN(tTime)) return 1;
  const diffDays = Math.floor((tTime - sTime) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 1;
  return Math.floor(diffDays / 7) + 1;
}

export function derivePhaseFromDate(
  sessionDate: string,
  phases: Pick<PlanPhaseRow, "phase_number" | "start_date" | "end_date" | "name">[]
): { phaseNumber: number | null; phaseName: string | null } {
  if (phases.length === 0) {
    return { phaseNumber: null, phaseName: null };
  }

  const sorted = [...phases].sort((a, b) => a.phase_number - b.phase_number);
  const exact = sorted.find(
    (p) => sessionDate >= p.start_date && sessionDate <= p.end_date
  );
  if (exact) {
    return { phaseNumber: exact.phase_number, phaseName: exact.name };
  }

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (first && sessionDate < first.start_date) {
    return { phaseNumber: first.phase_number, phaseName: first.name };
  }
  if (last && sessionDate > last.end_date) {
    return { phaseNumber: last.phase_number, phaseName: last.name };
  }

  return {
    phaseNumber: first?.phase_number ?? null,
    phaseName: first?.name ?? null,
  };
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const baseMs = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(baseMs)) return isoDate;
  const shifted = new Date(baseMs + deltaDays * 24 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

export function buildShiftedPhasesFromTemplate(
  templatePhases: PlanPhaseTemplate[],
  studentStartDate: string
): PlanPhaseTemplate[] {
  if (templatePhases.length === 0) {
    return Array.from({ length: 5 }, (_, idx) => {
      const start = shiftIsoDate(studentStartDate, idx * 14);
      const end = shiftIsoDate(start, 13);
      return {
        phaseNumber: idx + 1,
        name: `Phase ${idx + 1}`,
        startDate: start,
        endDate: end,
        sessionsPerWeek: 2,
        deliveryMode: "offline" as const,
        expectedVocab: "",
        expectedGrammar: "",
        expectedSkills: "",
        expectedAssessment: "",
      };
    });
  }

  const baseStart = templatePhases[0]?.startDate ?? studentStartDate;
  const baseMs = Date.parse(`${baseStart}T00:00:00Z`);
  const targetMs = Date.parse(`${studentStartDate}T00:00:00Z`);
  const deltaDays =
    Number.isNaN(baseMs) || Number.isNaN(targetMs)
      ? 0
      : Math.round((targetMs - baseMs) / (24 * 60 * 60 * 1000));

  if (deltaDays === 0) {
    return templatePhases;
  }

  return templatePhases.map((phase) => ({
    ...phase,
    startDate: shiftIsoDate(phase.startDate, deltaDays),
    endDate: shiftIsoDate(phase.endDate, deltaDays),
  }));
}
