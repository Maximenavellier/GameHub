export type LetterState = "correct" | "present" | "absent" | "empty";

export const MAX_ATTEMPTS = 6;

const STATE_PRIORITY: Record<LetterState, number> = {
  empty: 0,
  absent: 1,
  present: 2,
  correct: 3,
};

/**
 * Évalue une tentative contre le mot cible en gérant exactement
 * les lettres en double (passe 1 = bien placées, passe 2 = mal placées).
 */
export function evaluateGuess(guess: string, target: string): LetterState[] {
  const result: LetterState[] = Array(target.length).fill("absent");
  const remainingCounts: Record<string, number> = {};

  for (let i = 0; i < target.length; i++) {
    if (guess[i] === target[i]) {
      result[i] = "correct";
    } else {
      const ch = target[i];
      remainingCounts[ch] = (remainingCounts[ch] ?? 0) + 1;
    }
  }

  for (let i = 0; i < target.length; i++) {
    if (result[i] === "correct") continue;
    const ch = guess[i];
    if (remainingCounts[ch] && remainingCounts[ch] > 0) {
      result[i] = "present";
      remainingCounts[ch] -= 1;
    }
  }

  return result;
}

/** Fusionne les états pour le clavier virtuel (ne rétrograde jamais une lettre connue) */
export function buildKeyboardStates(
  guesses: string[],
  evaluations: LetterState[][]
): Record<string, LetterState> {
  const map: Record<string, LetterState> = {};
  for (let r = 0; r < guesses.length; r++) {
    const word = guesses[r];
    const evalRow = evaluations[r];
    if (!evalRow) continue;
    for (let c = 0; c < word.length; c++) {
      const letter = word[c];
      const nextState = evalRow[c];
      const prevState = map[letter] ?? "empty";
      if (STATE_PRIORITY[nextState] > STATE_PRIORITY[prevState]) {
        map[letter] = nextState;
      }
    }
  }
  return map;
}

/**
 * Score normalisé sur 1000 points :
 * - Victoire : barème selon le nombre d'essais (1->960, 2->890, 3->800, 4->690, 5->570, 6->450)
 *   + bonus rapidité jusqu'à +40 (plafonné à 1000).
 * - Défaite : crédit partiel 0..220 selon les lettres trouvées (utile pour départager un Duel).
 */
export function computeWordleScore(
  won: boolean,
  attemptsUsed: number,
  durationMs: number,
  evaluations: LetterState[][],
  wordLength: number
): number {
  if (won) {
    const baseByAttempt: Record<number, number> = {
      1: 960,
      2: 890,
      3: 800,
      4: 690,
      5: 570,
      6: 450,
    };
    const base = baseByAttempt[attemptsUsed] ?? 450;
    const seconds = Math.max(1, durationMs / 1000);
    const speedBonus = Math.round(Math.max(0, 40 - seconds * 0.25));
    return Math.min(1000, base + speedBonus);
  }

  // Crédit partiel en cas de défaite : meilleure ligne évaluée
  let bestRowScore = 0;
  for (const row of evaluations) {
    let rowPts = 0;
    for (const st of row) {
      if (st === "correct") rowPts += 1;
      else if (st === "present") rowPts += 0.45;
    }
    bestRowScore = Math.max(bestRowScore, rowPts / Math.max(1, wordLength));
  }
  return Math.round(bestRowScore * 220);
}

/** Génère la grille de partage sans spoiler */
export function buildSharePattern(evaluations: LetterState[][]): string {
  return evaluations
    .map((row) =>
      row
        .map((st) => (st === "correct" ? "🟩" : st === "present" ? "🟨" : "⬛"))
        .join("")
    )
    .join("\n");
}
