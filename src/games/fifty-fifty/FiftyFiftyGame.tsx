"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Scissors } from "lucide-react";
import type { GameProps, RoundDetail } from "@/types/game";
import { FIFTY_FIFTY_CONFIG } from "./config";
import {
  clipPolygonByLine,
  generateBauhausPolygon,
  polygonArea,
  polygonCentroid,
  type Vec2,
} from "./geometry";

const TOTAL_ROUNDS = 5;
const CANVAS_W = 640;
const CANVAS_H = 380;

interface CutResult {
  polyA: Vec2[];
  polyB: Vec2[];
  pctA: number;
  pctB: number;
  normal: Vec2;
  score: number;
}

export function FiftyFiftyGame({
  seed,
  mode,
  playerName,
  onComplete,
}: GameProps) {
  const shapes = useMemo(
    () =>
      Array.from({ length: TOTAL_ROUNDS }, (_, i) =>
        generateBauhausPolygon(seed, i, CANVAS_W, CANVAS_H)
      ),
    [seed]
  );

  const [roundIdx, setRoundIdx] = useState(0);
  const [dragStart, setDragStart] = useState<Vec2 | null>(null);
  const [dragEnd, setDragEnd] = useState<Vec2 | null>(null);
  const [cutResult, setCutResult] = useState<CutResult | null>(null);
  const [separation, setSeparation] = useState(0);
  const [hintMsg, setHintMsg] = useState<string | null>(null);
  const [roundDetails, setRoundDetails] = useState<RoundDetail[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  const currentShape = shapes[roundIdx];

  useEffect(() => {
    setRoundIdx(0);
    setDragStart(null);
    setDragEnd(null);
    setCutResult(null);
    setSeparation(0);
    setHintMsg(null);
    setRoundDetails([]);
    startedAtRef.current = Date.now();
  }, [seed]);

  // Dessin Bauhaus minimaliste sur <canvas>
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !currentShape) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Repères géométriques Bauhaus ultra-discrets
    ctx.strokeStyle = "#EFEFED";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(CANVAS_W / 2, 0);
    ctx.lineTo(CANVAS_W / 2, CANVAS_H);
    ctx.moveTo(0, CANVAS_H / 2);
    ctx.lineTo(CANVAS_W, CANVAS_H / 2);
    ctx.stroke();

    const drawPoly = (
      pts: Vec2[],
      fill: string,
      offset: Vec2 = { x: 0, y: 0 }
    ) => {
      if (pts.length < 3) return;
      ctx.save();
      ctx.translate(offset.x, offset.y);
      ctx.fillStyle = fill;
      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    if (!cutResult) {
      drawPoly(currentShape.vertices, currentShape.colorA);

      // Ligne de coupe en cours de tracé
      if (dragStart && dragEnd) {
        ctx.save();
        ctx.strokeStyle = "#141414";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(dragStart.x, dragStart.y);
        ctx.lineTo(dragEnd.x, dragEnd.y);
        ctx.stroke();
        ctx.restore();
      }
    } else {
      // Les deux moitiés s'écartent perpendiculairement à la ligne de coupe
      const offA = {
        x: cutResult.normal.x * separation,
        y: cutResult.normal.y * separation,
      };
      const offB = {
        x: -cutResult.normal.x * separation,
        y: -cutResult.normal.y * separation,
      };

      drawPoly(cutResult.polyA, currentShape.colorA, offA);
      drawPoly(cutResult.polyB, currentShape.colorB, offB);

      // Pourcentages exacts au centroïde de chaque moitié
      const drawPctLabel = (poly: Vec2[], pct: number, off: Vec2) => {
        const c = polygonCentroid(poly);
        const x = c.x + off.x;
        const y = c.y + off.y;
        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = "#141414";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(x - 32, y - 14, 64, 28, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#141414";
        ctx.font = "700 13px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${pct.toFixed(1)}%`, x, y + 0.5);
      };

      drawPctLabel(cutResult.polyA, cutResult.pctA, offA);
      drawPctLabel(cutResult.polyB, cutResult.pctB, offB);
    }
  }, [currentShape, dragStart, dragEnd, cutResult, separation]);

  const toCanvasPos = (clientX: number, clientY: number): Vec2 => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handlePointerUp = () => {
    if (!dragStart || !dragEnd || cutResult) {
      setDragStart(null);
      setDragEnd(null);
      return;
    }

    const dx = dragEnd.x - dragStart.x;
    const dy = dragEnd.y - dragStart.y;
    const len = Math.hypot(dx, dy);
    if (len < 25) {
      setDragStart(null);
      setDragEnd(null);
      return;
    }

    const polyA = clipPolygonByLine(currentShape.vertices, dragStart, dragEnd, 1);
    const polyB = clipPolygonByLine(currentShape.vertices, dragStart, dragEnd, -1);
    const areaA = polygonArea(polyA);
    const areaB = polygonArea(polyB);
    const total = areaA + areaB;

    if (areaA < total * 0.01 || areaB < total * 0.01) {
      setHintMsg("Tracez une ligne qui traverse toute la forme !");
      setDragStart(null);
      setDragEnd(null);
      return;
    }

    setHintMsg(null);
    const pctA = Math.round((areaA / total) * 1000) / 10;
    const pctB = Math.round((100 - pctA) * 10) / 10;
    const diff = Math.abs(50 - pctA);
    const roundScore = Math.max(0, Math.min(200, Math.round(200 * Math.exp(-diff / 6.5))));

    // Normale unitaire perpendiculaire à la coupe
    const normal = { x: -dy / len, y: dx / len };

    setCutResult({ polyA, polyB, pctA, pctB, normal, score: roundScore });
    setRoundDetails((prev) => [
      ...prev,
      {
        label: `Forme ${roundIdx + 1}`,
        score: roundScore,
        won: diff <= 3.5,
        metric: `${pctA.toFixed(1)}% / ${pctB.toFixed(1)}%`,
      },
    ]);

    // Animation d'écartement des 2 moitiés (0 -> 14px)
    const animStart = performance.now();
    const animDur = 360;
    const tick = (now: number) => {
      const t = Math.min(1, (now - animStart) / animDur);
      const eased = 1 - Math.pow(1 - t, 3);
      setSeparation(14 * eased);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const handleNextOrFinish = () => {
    if (roundIdx + 1 < TOTAL_ROUNDS) {
      setRoundIdx((i) => i + 1);
      setDragStart(null);
      setDragEnd(null);
      setCutResult(null);
      setSeparation(0);
      setHintMsg(null);
    } else {
      const totalScore = Math.min(
        1000,
        roundDetails.reduce((s, r) => s + r.score, 0)
      );
      const durationMs = Date.now() - startedAtRef.current;

      onComplete({
        gameId: FIFTY_FIFTY_CONFIG.id,
        mode,
        seed,
        normalizedScore: totalScore,
        won: totalScore >= 650,
        durationMs,
        primaryMetric: `${totalScore}/1000 pts`,
        sharePattern: roundDetails
          .map((r) => (r.score >= 175 ? "🟥" : r.score >= 120 ? "🟨" : "⬜"))
          .join(""),
        answerRevealed: `Score total sur ${TOTAL_ROUNDS} découpes : ${totalScore}/1000`,
        rounds: roundDetails,
        completedAt: new Date().toISOString(),
      });
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 text-[#141414]">
      {/* Barre Bauhaus */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#141414] bg-[#F2C94C] px-3 py-1 font-mono text-xs font-bold">
            <Scissors size={13} />
            FORME {roundIdx + 1}/{TOTAL_ROUNDS}
          </span>
          {playerName ? (
            <span className="rounded-lg border border-[#D4D4D0] bg-[#F3F3F1] px-2.5 py-1 text-xs font-semibold">
              Tour de {playerName}
            </span>
          ) : null}
        </div>

        <span className="font-mono text-xs font-bold text-[#595E6B]">
          Objectif : 50,0 % / 50,0 %
        </span>
      </div>

      {/* Canvas Bauhaus pur */}
      <div className="overflow-hidden rounded-2xl border-2 border-[#141414] bg-white shadow-[0_6px_0_0_#141414]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={(e) => {
            if (cutResult) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            const pt = toCanvasPos(e.clientX, e.clientY);
            setDragStart(pt);
            setDragEnd(pt);
            setHintMsg(null);
          }}
          onPointerMove={(e) => {
            if (!dragStart || cutResult) return;
            setDragEnd(toCanvasPos(e.clientX, e.clientY));
          }}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block aspect-[640/380] w-full cursor-crosshair touch-none select-none"
        />
      </div>

      {/* Pied de manche */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border-2 border-[#141414] bg-[#F3F3F1] p-4 sm:flex-row sm:items-center">
        {!cutResult ? (
          <p className="text-xs font-medium text-[#3F3F46]">
            {hintMsg ??
              "Glissez d'un bout à l'autre de la forme pour tracer votre unique trait de coupe."}
          </p>
        ) : (
          <>
            <div>
              <p className="font-mono text-lg font-bold text-[#141414]">
                {cutResult.pctA.toFixed(1)}% / {cutResult.pctB.toFixed(1)}%{" "}
                <span className="text-sm text-[#E03C31]">
                  (+{cutResult.score} pts)
                </span>
              </p>
              <p className="text-xs text-[#595E6B]">
                Écart au 50/50 : {Math.abs(50 - cutResult.pctA).toFixed(1)} %
              </p>
            </div>

            <button
              type="button"
              onClick={handleNextOrFinish}
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#141414] bg-[#E03C31] px-5 py-2.5 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#8F1D16] active:translate-y-[2px]"
            >
              <span>
                {roundIdx + 1 < TOTAL_ROUNDS
                  ? "Forme suivante"
                  : "Voir le bilan"}
              </span>
              <ArrowRight size={15} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
