import type { AvatarIconId, GameResult, RoundDetail } from "@/types/game";

/**
 * Payload compact encodé en base64url dans l'URL de défi (?challenge=...).
 * Ne contient jamais la réponse (answerRevealed) pour éviter tout spoil.
 */
export interface ChallengePayload {
  v: 1;
  g: string; // gameId
  var?: string; // variantId
  s: string; // seed
  n: string; // nom du challenger
  a: AvatarIconId; // avatar
  c: string; // couleur hex
  sc: number; // normalizedScore (0..1000)
  d: number; // durationMs
  w: boolean; // won
  m: string; // primaryMetric
  tb?: number; // tieBreaker
  p?: string; // sharePattern sans spoiler
  r?: RoundDetail[]; // détail par manche
  rc?: 5 | 10; // nombre de manches
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(encoded: string): string {
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const pad = base64.length % 4 === 0 ? "" : "=".repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeChallenge(
  result: GameResult,
  challenger: { name: string; avatar: AvatarIconId; color: string }
): string {
  const payload: ChallengePayload = {
    v: 1,
    g: result.gameId,
    var: result.variantId,
    s: result.seed,
    n: challenger.name.slice(0, 24),
    a: challenger.avatar,
    c: challenger.color,
    sc: Math.round(result.normalizedScore),
    d: Math.round(result.durationMs),
    w: result.won,
    m: result.primaryMetric,
    tb: result.tieBreaker,
    p: result.sharePattern,
    r: result.rounds,
    rc: result.roundCount,
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeChallenge(raw: string | null | undefined): ChallengePayload | null {
  if (!raw) return null;
  try {
    const json = fromBase64Url(raw);
    const parsed = JSON.parse(json) as Partial<ChallengePayload>;
    if (
      parsed.v !== 1 ||
      typeof parsed.g !== "string" ||
      typeof parsed.s !== "string" ||
      typeof parsed.n !== "string" ||
      typeof parsed.sc !== "number"
    ) {
      return null;
    }
    return parsed as ChallengePayload;
  } catch {
    return null;
  }
}

export function buildChallengeUrl(
  origin: string,
  result: GameResult,
  challenger: { name: string; avatar: AvatarIconId; color: string }
): string {
  const token = encodeChallenge(result, challenger);
  const url = new URL(`/play/${result.gameId}`, origin);
  url.searchParams.set("challenge", token);
  return url.toString();
}
