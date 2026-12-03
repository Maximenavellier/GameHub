import type { GameResult } from "@/types/game";

export type DuelWinner = "p1" | "p2" | "draw";

/**
 * Compare deux résultats sur la même seed :
 * 1. Score normalisé (0..1000) — le plus élevé gagne
 * 2. Victoire vs Défaite si même score
 * 3. TieBreaker si fourni (plus bas = mieux, ex: moins d'essais)
 * 4. Durée en ms (plus rapide gagne)
 */
export function compareGameResults(
  p1: Pick<GameResult, "normalizedScore" | "won" | "tieBreaker" | "durationMs">,
  p2: Pick<GameResult, "normalizedScore" | "won" | "tieBreaker" | "durationMs">
): DuelWinner {
  if (p1.normalizedScore !== p2.normalizedScore) {
    return p1.normalizedScore > p2.normalizedScore ? "p1" : "p2";
  }
  if (p1.won !== p2.won) {
    return p1.won ? "p1" : "p2";
  }
  if (
    p1.tieBreaker !== undefined &&
    p2.tieBreaker !== undefined &&
    p1.tieBreaker !== p2.tieBreaker
  ) {
    return p1.tieBreaker < p2.tieBreaker ? "p1" : "p2";
  }
  if (p1.durationMs !== p2.durationMs) {
    return p1.durationMs < p2.durationMs ? "p1" : "p2";
  }
  return "draw";
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds}s`;
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}
