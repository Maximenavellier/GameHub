"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { geoMercator, geoPath } from "d3-geo";
import type { FeatureCollection, Position } from "geojson";
import { Check, Eraser } from "lucide-react";
import type { GameProps, RoundDetail } from "@/types/game";
import { seededShuffle } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import { BORDIVIDE_CONFIG } from "./config";
import {
  BORDER_PAIRS,
  extractPairGeometry,
  haversineKm,
  type CountryMeta,
} from "./pairs";

const CANVAS_W = 700;
const CANVAS_H = 420;

interface Point2D {
  x: number;
  y: number;
}

interface ErrorConnector {
  from: Point2D;
  to: Point2D;
}

function FlagBadge({
  country,
  accentColor,
}: {
  country: CountryMeta;
  accentColor: string;
}) {
  const [c1, c2, c3] = country.flagColors;
  const isV = country.flagDir === "v";
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full border-2 bg-[#FFFDF8] px-3 py-1 text-xs font-bold text-[#1F2421] shadow-[0_2px_0_0_#C9C0AA]"
      style={{ borderColor: accentColor }}
    >
      <span className="inline-flex h-4 w-5 shrink-0 overflow-hidden rounded-[3px] border border-black/20">
        <span
          className={`flex h-full w-full ${isV ? "flex-row" : "flex-col"}`}
        >
          <span className="flex-1" style={{ backgroundColor: c1 }} />
          <span className="flex-1" style={{ backgroundColor: c2 }} />
          <span className="flex-1" style={{ backgroundColor: c3 }} />
        </span>
      </span>
      <span className="font-display">{country.name}</span>
    </span>
  );
}

function createHatchPattern(
  ctx: CanvasRenderingContext2D,
  strokeColor: string,
  bgColor: string,
  angleDeg: number
): CanvasPattern | null {
  const tile = document.createElement("canvas");
  tile.width = 12;
  tile.height = 12;
  const tctx = tile.getContext("2d");
  if (!tctx) return null;
  tctx.fillStyle = bgColor;
  tctx.fillRect(0, 0, 12, 12);
  tctx.strokeStyle = strokeColor;
  tctx.lineWidth = 1.25;
  tctx.beginPath();
  if (angleDeg > 0) {
    tctx.moveTo(-2, 14);
    tctx.lineTo(14, -2);
    tctx.moveTo(-2, 2);
    tctx.lineTo(2, -2);
    tctx.moveTo(10, 14);
    tctx.lineTo(14, 10);
  } else {
    tctx.moveTo(-2, -2);
    tctx.lineTo(14, 14);
    tctx.moveTo(10, -2);
    tctx.lineTo(14, 2);
    tctx.moveTo(-2, 10);
    tctx.lineTo(2, 14);
  }
  tctx.stroke();
  return ctx.createPattern(tile, "repeat");
}

export function BordivideGame({
  seed,
  mode,
  roundCount = 5,
  playerName,
  onComplete,
}: GameProps) {
  const totalRounds = roundCount;
  const pairs = useMemo(
    () => seededShuffle(BORDER_PAIRS, `bordivide:${seed}`).slice(0, totalRounds),
    [seed, totalRounds]
  );

  const [roundIdx, setRoundIdx] = useState(0);
  const [userPoints, setUserPoints] = useState<Point2D[]>([]);
  const [phase, setPhase] = useState<"drawing" | "revealing" | "revealed">(
    "drawing"
  );
  const [revealProgress, setRevealProgress] = useState(0);
  const [displayKm, setDisplayKm] = useState(0);
  const [roundScore, setRoundScore] = useState(0);
  const [connectors, setConnectors] = useState<ErrorConnector[]>([]);
  const [roundDetails, setRoundDetails] = useState<RoundDetail[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const startedAtRef = useRef<number>(Date.now());

  const currentPair = pairs[roundIdx];
  const geomData = useMemo(
    () => (currentPair ? extractPairGeometry(currentPair) : null),
    [currentPair]
  );

  // Projection d3-geo ajustée précisément sur les deux pays
  const { projection, projectedBorder, centroidA, centroidB } = useMemo(() => {
    if (!geomData) {
      return {
        projection: geoMercator(),
        projectedBorder: [] as Point2D[][],
        centroidA: [200, 210] as [number, number],
        centroidB: [500, 210] as [number, number],
      };
    }

    const combined: FeatureCollection = {
      type: "FeatureCollection",
      features: [geomData.featureA, geomData.featureB],
    };

    const proj = geoMercator().fitExtent(
      [
        [44, 44],
        [CANVAS_W - 44, CANVAS_H - 44],
      ],
      combined
    );

    const pathGen = geoPath(proj);
    const cA = pathGen.centroid(geomData.featureA);
    const cB = pathGen.centroid(geomData.featureB);

    const lines = geomData.borderMesh.coordinates.map((line) =>
      line
        .map((pos) => proj(pos as [number, number]))
        .filter((p): p is [number, number] => p !== null)
        .map(([x, y]) => ({ x, y }))
    );

    return {
      projection: proj,
      projectedBorder: lines,
      centroidA: cA,
      centroidB: cB,
    };
  }, [geomData]);

  useEffect(() => {
    setRoundIdx(0);
    setUserPoints([]);
    setPhase("drawing");
    setRevealProgress(0);
    setDisplayKm(0);
    setRoundScore(0);
    setConnectors([]);
    setRoundDetails([]);
    startedAtRef.current = Date.now();
  }, [seed]);

  // Rendu cartographique sur <canvas>
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !geomData) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // 1. Fond parchemin très clair + grille cartographique fine
    ctx.fillStyle = "#F7F3E9";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.strokeStyle = "#E6DEC9";
    ctx.lineWidth = 1;
    for (let x = 0; x <= CANVAS_W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, CANVAS_H);
      ctx.stroke();
    }
    for (let y = 0; y <= CANVAS_H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(CANVAS_W, y + 0.5);
      ctx.stroke();
    }

    const pathGen = geoPath(projection, ctx);

    // 2. Silhouettes des deux pays
    if (phase === "drawing") {
      // Avant validation : remplissage uniforme parchemin SANS frontière commune visible !
      ctx.fillStyle = "#E9E1CE";
      ctx.beginPath();
      pathGen(geomData.featureA);
      ctx.fill();
      ctx.beginPath();
      pathGen(geomData.featureB);
      ctx.fill();

      // Contour extérieur léger (on masque la frontière interne en repassant le fond par-dessus)
      ctx.strokeStyle = "#7D7563";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      pathGen(geomData.featureA);
      ctx.stroke();
      ctx.beginPath();
      pathGen(geomData.featureB);
      ctx.stroke();

      // Efface proprement la frontière commune pour ne pas la révéler !
      ctx.strokeStyle = "#E9E1CE";
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const line of projectedBorder) {
        if (line.length < 2) continue;
        ctx.beginPath();
        line.forEach((p, idx) =>
          idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
        );
        ctx.stroke();
      }
    } else {
      // Après validation : hachures fines colorées distinctes pour les deux pays
      const hatchA = createHatchPattern(ctx, "#3B7A6644", "#DFECE6", 45);
      const hatchB = createHatchPattern(ctx, "#C85A3B44", "#F4E5DF", -45);

      ctx.fillStyle = hatchA ?? "#DFECE6";
      ctx.beginPath();
      pathGen(geomData.featureA);
      ctx.fill();

      ctx.fillStyle = hatchB ?? "#F4E5DF";
      ctx.beginPath();
      pathGen(geomData.featureB);
      ctx.fill();

      ctx.strokeStyle = "#6E6758";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      pathGen(geomData.featureA);
      ctx.stroke();
      ctx.beginPath();
      pathGen(geomData.featureB);
      ctx.stroke();
    }

    // 3. Repères discrets des noms de pays aux centroïdes
    const drawCountryTag = (
      cx: number,
      cy: number,
      code: string,
      color: string
    ) => {
      if (Number.isNaN(cx) || Number.isNaN(cy)) return;
      const x = Math.max(36, Math.min(CANVAS_W - 36, cx));
      const y = Math.max(24, Math.min(CANVAS_H - 24, cy));
      ctx.fillStyle = "#FFFDF8E6";
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x - 18, y - 11, 36, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = "700 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(code, x, y + 0.5);
    };
    drawCountryTag(centroidA[0], centroidA[1], currentPair.a.code, "#1F6F54");
    drawCountryTag(centroidB[0], centroidB[1], currentPair.b.code, "#B84A2C");

    // 4. Lignes fines reliant le tracé du joueur à la vraie frontière
    if (revealProgress > 0.2 && connectors.length > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.65, (revealProgress - 0.2) * 0.9);
      ctx.strokeStyle = "#9A3412";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      for (const conn of connectors) {
        ctx.beginPath();
        ctx.moveTo(conn.from.x, conn.from.y);
        ctx.lineTo(conn.to.x, conn.to.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Tracé du joueur (encre bleu marine)
    if (userPoints.length > 1) {
      ctx.strokeStyle = "#1E3A8A";
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      userPoints.forEach((p, i) =>
        i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
      );
      ctx.stroke();
    }

    // 6. Vraie frontière dessinée progressivement en trait plein cramoisi
    if (revealProgress > 0) {
      ctx.strokeStyle = "#C82829";
      ctx.lineWidth = 3.6;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const line of projectedBorder) {
        if (line.length < 2) continue;
        const limit = Math.max(1, Math.floor(revealProgress * (line.length - 1)));
        ctx.beginPath();
        for (let i = 0; i <= limit; i++) {
          if (i === 0) ctx.moveTo(line[i].x, line[i].y);
          else ctx.lineTo(line[i].x, line[i].y);
        }
        ctx.stroke();
      }
    }
  }, [
    geomData,
    projection,
    projectedBorder,
    centroidA,
    centroidB,
    currentPair,
    phase,
    userPoints,
    revealProgress,
    connectors,
  ]);

  const getPointerPos = (clientX: number, clientY: number): Point2D => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handleValidate = useCallback(() => {
    if (phase !== "drawing" || userPoints.length < 4 || !geomData) return;

    // Échantillonne jusqu'à 24 points du tracé joueur
    const step = Math.max(1, Math.floor(userPoints.length / 24));
    const sampledUser: Point2D[] = [];
    for (let i = 0; i < userPoints.length; i += step) {
      sampledUser.push(userPoints[i]);
    }
    if (sampledUser[sampledUser.length - 1] !== userPoints[userPoints.length - 1]) {
      sampledUser.push(userPoints[userPoints.length - 1]);
    }

    const flatBorder2D = projectedBorder.flat();
    const borderGeo = geomData.borderPoints;

    let sumKm = 0;
    let validCount = 0;
    const newConnectors: ErrorConnector[] = [];

    for (const pt of sampledUser) {
      const geoUser = projection.invert?.([pt.x, pt.y]);
      if (!geoUser || borderGeo.length === 0) continue;

      let bestKm = Infinity;
      let bestIdx = 0;
      for (let i = 0; i < borderGeo.length; i++) {
        const d = haversineKm(geoUser as Position, borderGeo[i]);
        if (d < bestKm) {
          bestKm = d;
          bestIdx = i;
        }
      }
      sumKm += bestKm;
      validCount += 1;

      if (flatBorder2D[bestIdx]) {
        newConnectors.push({ from: pt, to: flatBorder2D[bestIdx] });
      }
    }

    // Aussi pénalise si le joueur n'a tracé qu'un minuscule trait (distance vraie frontière -> tracé)
    let reverseSumKm = 0;
    let reverseCount = 0;
    const bStep = Math.max(1, Math.floor(borderGeo.length / 18));
    for (let i = 0; i < borderGeo.length; i += bStep) {
      let bestKm = Infinity;
      for (const pt of sampledUser) {
        const geoUser = projection.invert?.([pt.x, pt.y]);
        if (!geoUser) continue;
        const d = haversineKm(borderGeo[i], geoUser as Position);
        if (d < bestKm) bestKm = d;
      }
      if (bestKm < Infinity) {
        reverseSumKm += bestKm;
        reverseCount += 1;
      }
    }

    const avgUserToBorder = validCount > 0 ? sumKm / validCount : 300;
    const avgBorderToUser = reverseCount > 0 ? reverseSumKm / reverseCount : 300;
    const meanKm = Math.round((avgUserToBorder * 0.6 + avgBorderToUser * 0.4));

    // Score /1000 normalisé par rapport à la taille de la frontière
    const scaleKm = Math.max(180, geomData.borderLengthKm * 0.42);
    const pts = Math.max(0, Math.min(1000, Math.round(1000 * Math.exp(-meanKm / scaleKm))));

    setConnectors(newConnectors);
    setRoundScore(pts);
    setPhase("revealing");

    const start = performance.now();
    const duration = 850;
    const animate = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setRevealProgress(eased);
      setDisplayKm(Math.round(meanKm * eased));
      if (t < 1) {
        requestAnimationFrame(animate);
      } else {
        setPhase("revealed");
        if (pts >= 550) {
          sfx.playSuccess();
        } else {
          sfx.playPop();
        }
        setRoundDetails((prev) => [
          ...prev,
          {
            label: `${currentPair.a.name} / ${currentPair.b.name}`,
            score: pts,
            won: pts >= 550,
            metric: `${meanKm} km`,
          },
        ]);
      }
    };
    requestAnimationFrame(animate);
  }, [phase, userPoints, geomData, projectedBorder, projection, currentPair]);

  const handleNextOrFinish = () => {
    if (roundIdx + 1 < totalRounds) {
      setRoundIdx((i) => i + 1);
      setUserPoints([]);
      setPhase("drawing");
      setRevealProgress(0);
      setDisplayKm(0);
      setRoundScore(0);
      setConnectors([]);
    } else {
      const avgScore = Math.round(
        roundDetails.reduce((s, r) => s + r.score, 0) / totalRounds
      );
      const avgKm = Math.round(
        roundDetails.reduce((s, r) => s + parseInt(r.metric ?? "0", 10), 0) /
          totalRounds
      );
      const durationMs = Date.now() - startedAtRef.current;

      onComplete({
        gameId: BORDIVIDE_CONFIG.id,
        mode,
        seed,
        normalizedScore: avgScore,
        won: avgScore >= 550,
        durationMs,
        primaryMetric: `${avgKm} km moy.`,
        tieBreaker: avgKm,
        sharePattern: roundDetails
          .map((r) => (r.score >= 750 ? "🟩" : r.score >= 500 ? "🟨" : "🟥"))
          .join(""),
        answerRevealed: `Erreur moyenne : ${avgKm} km (${avgScore}/1000)`,
        rounds: roundDetails,
        roundCount: totalRounds,
        completedAt: new Date().toISOString(),
      });
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 text-[#1F2421]">
      {/* En-tête cartographique + drapeaux */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-lg border-2 border-[#1F6F54] bg-[#FFFDF8] px-3 py-1 font-mono text-xs font-bold text-[#1F6F54]">
            FRONTIÈRE {roundIdx + 1}/{totalRounds}
          </span>
          {playerName ? (
            <span className="rounded-lg border border-[#C9C0AA] bg-[#ECE6D8] px-2.5 py-1 text-xs font-semibold text-[#5C5647]">
              Tour de {playerName}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FlagBadge country={currentPair.a} accentColor="#1F6F54" />
          <span className="font-mono text-xs font-bold text-[#7D7563]">/</span>
          <FlagBadge country={currentPair.b} accentColor="#B84A2C" />
        </div>
      </div>

      {/* Carte interactive */}
      <div className="overflow-hidden rounded-2xl border-2 border-[#5C5647] bg-[#F7F3E9] shadow-[0_6px_0_0_#5C5647]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={(e) => {
            if (phase !== "drawing") return;
            isDrawingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            setUserPoints([getPointerPos(e.clientX, e.clientY)]);
          }}
          onPointerMove={(e) => {
            if (!isDrawingRef.current || phase !== "drawing") return;
            const pt = getPointerPos(e.clientX, e.clientY);
            setUserPoints((prev) => {
              const last = prev[prev.length - 1];
              if (
                last &&
                Math.hypot(pt.x - last.x, pt.y - last.y) < 3.5
              ) {
                return prev;
              }
              return [...prev, pt];
            });
          }}
          onPointerUp={() => {
            isDrawingRef.current = false;
          }}
          onPointerCancel={() => {
            isDrawingRef.current = false;
          }}
          className="block aspect-[700/420] w-full cursor-crosshair touch-none select-none"
        />
      </div>

      {/* Barre d'actions & verdict de manche */}
      {phase === "revealed" ? (
        <GameContinueBar
          label={
            roundIdx + 1 < totalRounds
              ? "Manche suivante"
              : "Voir le score final"
          }
          summary={`Erreur moyenne : ${displayKm} km • ${roundScore}/1000`}
          subtext={`Frontière entre ${currentPair.a.name} et ${currentPair.b.name}`}
          tone="light"
          onContinue={handleNextOrFinish}
        />
      ) : (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border-2 border-[#C9C0AA] bg-[#FFFDF8] p-4 sm:flex-row sm:items-center">
          {phase === "drawing" ? (
            <>
              <p className="text-xs text-[#5C5647]">
                Tracez à main levée la frontière entre{" "}
                <strong className="text-[#1F2421]">{currentPair.a.name}</strong> et{" "}
                <strong className="text-[#1F2421]">{currentPair.b.name}</strong>.
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUserPoints([])}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#C9C0AA] bg-[#F7F3E9] px-3 py-2 text-xs font-semibold text-[#5C5647] hover:border-[#1F2421]"
                >
                  <Eraser size={14} />
                  <span>Effacer</span>
                </button>
                <button
                  type="button"
                  disabled={userPoints.length < 4}
                  onClick={handleValidate}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#124634] bg-[#1F6F54] px-4 py-2 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#124634] active:translate-y-[2px] disabled:opacity-45"
                >
                  <Check size={15} />
                  <span>Valider le tracé</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-baseline gap-4">
              <div>
                <span className="block text-[11px] text-[#5C5647]">
                  Erreur moyenne
                </span>
                <span className="font-mono text-2xl font-bold text-[#C82829]">
                  {displayKm} km
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-[#5C5647]">
                  Score manche
                </span>
                <span className="font-mono text-2xl font-bold text-[#1F6F54]">
                  {roundScore}
                  <span className="text-xs font-normal text-[#5C5647]">
                    /1000
                  </span>
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
