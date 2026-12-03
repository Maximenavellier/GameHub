/**
 * Générateur pseudo-aléatoire déterministe (Mulberry32 + FNV-1a hash).
 * Garantit que tous les joueurs et les deux joueurs d'un Duel obtiennent
 * exactement la même manche pour une seed donnée.
 */

export function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createPRNG(seed: string): () => number {
  let state = hashSeed(seed) || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Date locale au format YYYY-MM-DD (ex: "2026-12-03") */
export function getTodayDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Seed quotidienne déterministe par jeu et variante */
export function getDailySeed(
  gameId: string,
  variantId?: string,
  dateKey: string = getTodayDateKey()
): string {
  return variantId ? `${dateKey}:${gameId}:${variantId}` : `${dateKey}:${gameId}`;
}

/** Seed aléatoire courte et lisible pour le mode Entraînement / Duel */
export function generateRandomSeed(prefix = "gh"): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${prefix}-${out}`;
}

export function seededPick<T>(items: readonly T[], seed: string): T {
  const roundMatch = seed.match(/^(.*)#r(\d+)$/);
  if (roundMatch) {
    const [, baseSeed, idxStr] = roundMatch;
    const shuffled = seededShuffle(items, baseSeed);
    return shuffled[parseInt(idxStr, 10) % shuffled.length];
  }
  const rng = createPRNG(seed);
  const index = Math.floor(rng() * items.length);
  return items[index];
}

export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const rng = createPRNG(seed);
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Calcule l'écart en jours calendaires entre deux dates YYYY-MM-DD */
export function diffDays(dateA: string, dateB: string): number {
  const [yA, mA, dA] = dateA.split("-").map(Number);
  const [yB, mB, dB] = dateB.split("-").map(Number);
  const utcA = Date.UTC(yA, mA - 1, dA);
  const utcB = Date.UTC(yB, mB - 1, dB);
  return Math.round((utcB - utcA) / 86400000);
}
