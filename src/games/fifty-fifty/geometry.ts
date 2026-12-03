import { createPRNG } from "@/lib/seed";

export interface Vec2 {
  x: number;
  y: number;
}

export interface BauhausShape {
  vertices: Vec2[];
  colorA: string;
  colorB: string;
}

const BAUHAUS_PAIRS: Array<[string, string]> = [
  ["#E03C31", "#1D56B8"],
  ["#1D56B8", "#F2C94C"],
  ["#E03C31", "#F2C94C"],
  ["#141414", "#E03C31"],
  ["#1D56B8", "#E03C31"],
];

/** Génère un polygone convexe asymétrique déterministe centré dans le canvas */
export function generateBauhausPolygon(
  seed: string,
  roundIdx: number,
  width: number,
  height: number
): BauhausShape {
  const rng = createPRNG(`fifty:${seed}:r${roundIdx}`);
  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.min(width, height) * 0.37;

  // Génère des points aléatoires et calcule leur enveloppe convexe (Andrew's monotone chain)
  // pour garantir un polygone strictement convexe mais clairement asymétrique !
  const rawPts: Vec2[] = [];
  const count = 9 + Math.floor(rng() * 5);
  const skewX = 0.75 + rng() * 0.55;
  const skewY = 0.75 + rng() * 0.55;
  const shiftX = (rng() - 0.5) * 40;
  const shiftY = (rng() - 0.5) * 28;

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const rad = maxR * (0.48 + rng() * 0.52);
    rawPts.push({
      x: cx + shiftX + Math.cos(angle) * rad * skewX,
      y: cy + shiftY + Math.sin(angle) * rad * skewY,
    });
  }

  const hull = convexHull(rawPts);
  // Recentre le polygone sur le canvas
  const cent = polygonCentroid(hull);
  const dx = cx - cent.x;
  const dy = cy - cent.y;
  const centered = hull.map((p) => ({ x: p.x + dx, y: p.y + dy }));

  const [colorA, colorB] = BAUHAUS_PAIRS[roundIdx % BAUHAUS_PAIRS.length];
  return { vertices: centered, colorA, colorB };
}

function cross(o: Vec2, a: Vec2, b: Vec2): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function convexHull(points: Vec2[]): Vec2[] {
  const pts = [...points].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
  if (pts.length <= 3) return pts;

  const lower: Vec2[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Vec2[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

/** Aire exacte d'un polygone (formule de Gauss / Shoelace) */
export function polygonArea(poly: Vec2[]): number {
  if (poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

export function polygonCentroid(poly: Vec2[]): Vec2 {
  if (poly.length === 0) return { x: 0, y: 0 };
  let cx = 0;
  let cy = 0;
  let area2 = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const f = a.x * b.y - b.x * a.y;
    area2 += f;
    cx += (a.x + b.x) * f;
    cy += (a.y + b.y) * f;
  }
  if (Math.abs(area2) < 1e-6) {
    return {
      x: poly.reduce((s, p) => s + p.x, 0) / poly.length,
      y: poly.reduce((s, p) => s + p.y, 0) / poly.length,
    };
  }
  return { x: cx / (3 * area2), y: cy / (3 * area2) };
}

/** Découpe un polygone convexe par le demi-plan d'une droite (p1 -> p2) selon side (+1 ou -1) */
export function clipPolygonByLine(
  poly: Vec2[],
  p1: Vec2,
  p2: Vec2,
  side: 1 | -1
): Vec2[] {
  const out: Vec2[] = [];
  const evalSide = (p: Vec2) =>
    ((p2.x - p1.x) * (p.y - p1.y) - (p2.y - p1.y) * (p.x - p1.x)) * side;

  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i];
    const prev = poly[(i + poly.length - 1) % poly.length];
    const dCurr = evalSide(curr);
    const dPrev = evalSide(prev);

    if (dCurr >= 0) {
      if (dPrev < 0) {
        const t = dPrev / (dPrev - dCurr);
        out.push({
          x: prev.x + t * (curr.x - prev.x),
          y: prev.y + t * (curr.y - prev.y),
        });
      }
      out.push(curr);
    } else if (dPrev >= 0) {
      const t = dPrev / (dPrev - dCurr);
      out.push({
        x: prev.x + t * (curr.x - prev.x),
        y: prev.y + t * (curr.y - prev.y),
      });
    }
  }
  return out;
}
