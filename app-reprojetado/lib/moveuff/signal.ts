import type { StudyBikeSnapshot } from "@/lib/study/domain";

export const SIGNAL_BARS_TOTAL = 3;

export interface SignalLevel {
  bars: number;
  label: string;
}

const LEVELS: Record<StudyBikeSnapshot["communication"], SignalLevel> = {
  normal: { bars: 3, label: "Bom" },
  degraded: { bars: 1, label: "Fraco" },
  lost: { bars: 0, label: "Sem sinal" },
};

export const signalOf = (communication: StudyBikeSnapshot["communication"]): SignalLevel => LEVELS[communication];
