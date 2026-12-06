import type { StudyGeoPosition, StudyScenario } from "@/lib/study/domain";
import { userCodeForBike } from "./loan";
import type { OperationsState } from "./operations";
import { scenarioClock } from "./format";

export type ReportCategory = "tire" | "chain" | "brake" | "handlebar" | "assist" | "other";

export const REPORT_CATEGORY_LABEL: Record<ReportCategory, string> = {
  tire: "Pneu",
  chain: "Corrente",
  brake: "Freio",
  handlebar: "Guidão",
  assist: "Assistência elétrica",
  other: "Outro",
};

export type ReportStatus = "new" | "forwarded" | "archived";

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  new: "Novo",
  forwarded: "Encaminhado",
  archived: "Arquivado",
};

export type ArchiveReason = "solved" | "duplicate" | "unfounded";

export const ARCHIVE_REASON_LABEL: Record<ArchiveReason, string> = {
  solved: "Resolvido sem chamado",
  duplicate: "Repetido: outro relato ou chamado já cobre",
  unfounded: "Não se confirmou",
};

export interface ReportArchive {
  atIso: string;
  author: string;
  reason: ArchiveReason;
}

export interface UserReport {
  id: string;
  bikeId: string;
  userCode: string;
  category: ReportCategory;
  text: string;
  atIso: string;
  position: StudyGeoPosition;
  seedArchive?: ReportArchive;
}

function isoAt(scenario: StudyScenario, hhmm: string): string {
  return `${scenario.virtualStartIso.slice(0, 10)}T${hhmm}:00-03:00`;
}

function categoryOf(text: string): ReportCategory {
  const t = text.toLowerCase();
  if (t.includes("pneu")) return "tire";
  if (t.includes("corrente")) return "chain";
  if (t.includes("freio")) return "brake";
  if (t.includes("guidão") || t.includes("guidao")) return "handlebar";
  if (t.includes("motor") || t.includes("assist")) return "assist";
  return "other";
}

const FULL_TEXT: Record<string, string> = {
  UYI4K09: "Pneu traseiro furado, não dá para seguir pedalando. Deixei a bicicleta perto do bloco E.",
};

const DEMO_HISTORY: ReadonlyArray<{
  bikeId: string;
  time: string;
  category: ReportCategory;
  text: string;
  archive: { time: string; author: string; reason: ArchiveReason };
}> = [
  {
    bikeId: "NMA2L11",
    time: "08:42",
    category: "chain",
    text: "A corrente saiu duas vezes no caminho. Coloquei de volta, mas está frouxa.",
    archive: { time: "09:15", author: "Bruno Lima", reason: "solved" },
  },
  {
    bikeId: "OPS7M28",
    time: "11:20",
    category: "brake",
    text: "Freio da frente meio fraco na descida.",
    archive: { time: "11:48", author: "Bruno Lima", reason: "unfounded" },
  },
];

export function reportsFor(scenario: StudyScenario): UserReport[] {
  const position = (bikeId: string): StudyGeoPosition => {
    const bike = scenario.bikes.find((b) => b.id === bikeId);
    return bike?.geoInitialPosition ?? scenario.map.googleCenter;
  };
  const history: UserReport[] =
    scenario.version === "fleet-demo"
      ? DEMO_HISTORY.map((h) => ({
          id: "",
          bikeId: h.bikeId,
          userCode: userCodeForBike(`${h.bikeId}#manha`),
          category: h.category,
          text: h.text,
          atIso: isoAt(scenario, h.time),
          position: position(h.bikeId),
          seedArchive: { atIso: isoAt(scenario, h.archive.time), author: h.archive.author, reason: h.archive.reason },
        }))
      : [];
  const fromFacts: UserReport[] = scenario.bikes
    .filter((b) => b.facts?.userReport)
    .map((b) => {
      const event = scenario.events.find((e) => e.bikeId === b.id && e.title === "Relato pelo app");
      const text = b.facts!.userReport!;
      return {
        id: "",
        bikeId: b.id,
        userCode: userCodeForBike(b.id),
        category: categoryOf(text),
        text: FULL_TEXT[b.id] ?? text,
        atIso: isoAt(scenario, event?.scenarioTime ?? scenario.virtualStartIso.slice(11, 16)),
        position: position(b.id),
      };
    });
  return [...history, ...fromFacts]
    .sort((a, b) => a.atIso.localeCompare(b.atIso))
    .map((r, i) => ({ ...r, id: `RL-${String(i + 1).padStart(3, "0")}` }));
}

export function archiveOf(report: UserReport, state: OperationsState): ReportArchive | null {
  return state.reportArchives[report.id] ?? report.seedArchive ?? null;
}

export function callOf(report: UserReport, state: OperationsState) {
  const at = Date.parse(report.atIso);
  return state.calls.find((c) => c.bikeId === report.bikeId && Date.parse(c.createdAtIso) >= at) ?? null;
}

export function reportStatus(report: UserReport, state: OperationsState): ReportStatus {
  if (archiveOf(report, state)) return "archived";
  if (callOf(report, state)) return "forwarded";
  return "new";
}

export function repliesOf(report: UserReport, state: OperationsState) {
  const at = Date.parse(report.atIso);
  return state.messages.filter(
    (m) => m.userCode === report.userCode && m.bikeId === report.bikeId && Date.parse(m.atIso) >= at,
  );
}

export function reportCallNote(report: UserReport): string {
  return `Relato ${report.id} (${scenarioClock(report.atIso)}): ${report.text}`.slice(0, 280);
}
