import type { CinemaMovie } from "@/games/cinema-shared/types";

export type MatchLevel = "exact" | "close" | "wrong";
export type DirectionHint = "higher" | "lower" | null;

export interface AttributeComparison {
  key: "year" | "genres" | "director" | "runtime" | "rating" | "country";
  label: string;
  value: string;
  level: MatchLevel;
  direction: DirectionHint;
}

export interface GuessRow {
  movie: CinemaMovie;
  cells: AttributeComparison[];
  isVictory: boolean;
}

export const MAX_DEDUCTION_ATTEMPTS = 8;

export function compareMovieGuess(
  guess: CinemaMovie,
  target: CinemaMovie
): GuessRow {
  // 1. Année
  const yearDiff = Math.abs(guess.year - target.year);
  const yearLevel: MatchLevel =
    yearDiff === 0 ? "exact" : yearDiff <= 5 ? "close" : "wrong";
  const yearDir: DirectionHint =
    guess.year === target.year
      ? null
      : target.year > guess.year
        ? "higher"
        : "lower";

  // 2. Genres
  const targetGenres = new Set(target.genres);
  const sharedGenres = guess.genres.filter((g) => targetGenres.has(g));
  const genresLevel: MatchLevel =
    sharedGenres.length === target.genres.length &&
    guess.genres.length === target.genres.length
      ? "exact"
      : sharedGenres.length > 0
        ? "close"
        : "wrong";

  // 3. Réalisateur
  const directorLevel: MatchLevel =
    guess.director === target.director ? "exact" : "wrong";

  // 4. Durée
  const runtimeDiff = Math.abs(guess.runtime - target.runtime);
  const runtimeLevel: MatchLevel =
    runtimeDiff === 0 ? "exact" : runtimeDiff <= 15 ? "close" : "wrong";
  const runtimeDir: DirectionHint =
    guess.runtime === target.runtime
      ? null
      : target.runtime > guess.runtime
        ? "higher"
        : "lower";

  // 5. Note moyenne
  const ratingDiff = Math.abs(guess.rating - target.rating);
  const ratingLevel: MatchLevel =
    ratingDiff <= 0.15 ? "exact" : ratingDiff <= 0.5 ? "close" : "wrong";
  const ratingDir: DirectionHint =
    ratingDiff <= 0.05
      ? null
      : target.rating > guess.rating
        ? "higher"
        : "lower";

  // 6. Pays
  const countryLevel: MatchLevel =
    guess.country === target.country ? "exact" : "wrong";

  const cells: AttributeComparison[] = [
    {
      key: "year",
      label: "Année",
      value: String(guess.year),
      level: yearLevel,
      direction: yearDir,
    },
    {
      key: "genres",
      label: "Genres",
      value: guess.genres.slice(0, 2).join(", "),
      level: genresLevel,
      direction: null,
    },
    {
      key: "director",
      label: "Réalisateur",
      value: guess.director,
      level: directorLevel,
      direction: null,
    },
    {
      key: "runtime",
      label: "Durée",
      value: `${guess.runtime} min`,
      level: runtimeLevel,
      direction: runtimeDir,
    },
    {
      key: "rating",
      label: "Note",
      value: `${guess.rating.toFixed(1)}/10`,
      level: ratingLevel,
      direction: ratingDir,
    },
    {
      key: "country",
      label: "Pays",
      value: guess.country,
      level: countryLevel,
      direction: null,
    },
  ];

  return {
    movie: guess,
    cells,
    isVictory: guess.id === target.id,
  };
}

export function computeDeductionScore(
  won: boolean,
  attempts: number,
  durationMs: number,
  rows: GuessRow[]
): number {
  if (won) {
    const base = Math.max(400, 980 - (attempts - 1) * 80);
    const speedBonus = Math.round(Math.max(0, 20 - durationMs / 10000));
    return Math.min(1000, base + speedBonus);
  }
  // Crédit partiel selon la meilleure ligne d'attributs trouvés
  let best = 0;
  for (const row of rows) {
    const pts = row.cells.reduce(
      (sum, c) => sum + (c.level === "exact" ? 1 : c.level === "close" ? 0.5 : 0),
      0
    );
    best = Math.max(best, pts / row.cells.length);
  }
  return Math.round(best * 250);
}

export function buildDeductionSharePattern(rows: GuessRow[]): string {
  return rows
    .map((r) =>
      r.cells
        .map((c) => (c.level === "exact" ? "🟩" : c.level === "close" ? "🟧" : "⬛"))
        .join("")
    )
    .join("\n");
}
