"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Eraser } from "lucide-react";
import type { GameProps, RoundDetail } from "@/types/game";
import { seededShuffle } from "@/lib/seed";
import datasetsData from "./datasets.json";
import { EXTRAPLOT_CONFIG } from "./config";

interface ExtraplotDataset {
  id: string;
  title: string;
  xStart: string;
  xEnd: string;
  yMin: number;
  yMax: number;
  unit: string;
  points: number[];
  note: string;
}

const ALL_DATASETS = datasetsData as ExtraplotDataset[];
const TOTAL_ROUNDS = 3;
const CANVAS_W = 680;
const CANVAS_H = 320;
const PAD = { left: 56, right: 24, top: 24, bottom: 38 };
const SAMPLE_COUNT = 60;

function interpolateTrueCurve(points: number[], count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const pos = (i / (count - 1)) * (points.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(points.length - 1, lo + 1);
    const frac = pos - lo;
    out.push(points[lo] + (points[hi] - points[lo]) * frac);
  }
  return out;
}

export function ExtraplotGame({
  seed,
  mode,
  playerName,
  onComplete,
}: GameProps) {
  const datasets = useMemo(
    () => seededShuffle(ALL_DATASETS, `extraplot:${seed}`).slice(0, TOTAL_ROUNDS),
    [seed]
  );

  const [roundIdx, setRoundIdx] = useState(0);
  const [userSamples, setUserSamples] = useState<Array<number | null>>(() =>
    Array(SAMPLE_COUNT).fill(null)
  );
  const [phase, setPhase] = useState<"drawing" | "revealing" | "revealed">(
    "drawing"
  );
  const [revealProgress, setRevealProgress] = useState(0);
  const [displayPct, setDisplayPct] = useState(0);
  const [targetPct, setTargetPct] = useState(0);
  const [roundDetails, setRoundDetails] = useState<RoundDetail[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastSampleIdxRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  const currentDs = datasets[roundIdx];
  const trueSamples = useMemo(
    () => (currentDs ? interpolateTrueCurve(currentDs.points, SAMPLE_COUNT) : []),
    [currentDs]
  );

  const resetRoundState = useCallback((ds: ExtraplotDataset) => {
    const init = Array<number | null>(SAMPLE_COUNT).fill(null);
    init[0] = ds.points[0];
    setUserSamples(init);
    setPhase("drawing");
    setRevealProgress(0);
    setDisplayPct(0);
    setTargetPct(0);
    lastSampleIdxRef.current = null;
  }, []);

  useEffect(() => {
    setRoundIdx(0);
    setRoundDetails([]);
    startedAtRef.current = Date.now();
    if (datasets[0]) resetRoundState(datasets[0]);
  }, [datasets, resetRoundState]);

  const plotW = CANVAS_W - PAD.left - PAD.right;
  const plotH = CANVAS_H - PAD.top - PAD.bottom;

  const valueToY = useCallback(
    (val: number) => {
      const ratio = (val - currentDs.yMin) / (currentDs.yMax - currentDs.yMin);
      return PAD.top + plotH * (1 - Math.max(0, Math.min(1, ratio)));
    },
    [currentDs, plotH]
  );

  const yToValue = useCallback(
    (y: number) => {
      const ratio = 1 - Math.max(0, Math.min(1, (y - PAD.top) / plotH));
      return currentDs.yMin + ratio * (currentDs.yMax - currentDs.yMin);
    },
    [currentDs, plotH]
  );

  const sampleToX = useCallback(
    (idx: number) => PAD.left + (idx / (SAMPLE_COUNT - 1)) * plotW,
    [plotW]
  );

  // Rendu canvas éditorial Data-Viz
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !currentDs) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Fond blanc cassé
    ctx.fillStyle = "#FCFBF8";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Grille fine horizontale & verticale
    ctx.strokeStyle = "#E6E2D8";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = PAD.top + (i / 4) * plotH;
      ctx.beginPath();
      ctx.moveTo(PAD.left, y + 0.5);
      ctx.lineTo(CANVAS_W - PAD.right, y + 0.5);
      ctx.stroke();

      const val =
        currentDs.yMax - (i / 4) * (currentDs.yMax - currentDs.yMin);
      ctx.fillStyle = "#6B7280";
      ctx.font = "500 11px ui-monospace, monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const label =
        Math.abs(val) >= 100
          ? String(Math.round(val))
          : Number(val.toFixed(1)).toString();
      ctx.fillText(label, PAD.left - 10, y);
    }

    for (let i = 0; i <= 4; i++) {
      const x = PAD.left + (i / 4) * plotW;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, PAD.top);
      ctx.lineTo(x + 0.5, PAD.top + plotH);
      ctx.stroke();
    }

    // Axes X & Y nets
    ctx.strokeStyle = "#1F2937";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PAD.left, PAD.top);
    ctx.lineTo(PAD.left, PAD.top + plotH);
    ctx.lineTo(CANVAS_W - PAD.right, PAD.top + plotH);
    ctx.stroke();

    // Labels X début / fin
    ctx.fillStyle = "#374151";
    ctx.font = "600 11px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText(currentDs.xStart, PAD.left, CANVAS_H - 14);
    ctx.textAlign = "right";
    ctx.fillText(currentDs.xEnd, CANVAS_W - PAD.right, CANVAS_H - 14);
    ctx.textAlign = "center";
    ctx.fillStyle = "#6B7280";
    ctx.fillText(currentDs.unit, PAD.left - 24, 12);

    // Zone d'écart entre courbe utilisateur et vraie courbe (en fondu)
    if (revealProgress > 0) {
      const maxIdx = Math.max(
        1,
        Math.floor(revealProgress * (SAMPLE_COUNT - 1))
      );
      ctx.save();
      ctx.globalAlpha = Math.min(0.24, revealProgress * 0.24);
      ctx.fillStyle = "#E05A47";
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= maxIdx; i++) {
        const u = userSamples[i] ?? currentDs.points[0];
        const x = sampleToX(i);
        const y = valueToY(u);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      for (let i = maxIdx; i >= 0; i--) {
        ctx.lineTo(sampleToX(i), valueToY(trueSamples[i]));
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Courbe utilisateur (bleu encre)
    ctx.strokeStyle = "#1D4ED8";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    let inStroke = false;
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const val = userSamples[i];
      if (val === null) {
        inStroke = false;
        continue;
      }
      const x = sampleToX(i);
      const y = valueToY(val);
      if (!inStroke) {
        ctx.moveTo(x, y);
        inStroke = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // Point de départ ancré
    const startY = valueToY(currentDs.points[0]);
    ctx.fillStyle = "#1D4ED8";
    ctx.beginPath();
    ctx.arc(PAD.left, startY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Vraie courbe (corail) tracée dynamiquement de gauche à droite en 800ms
    if (revealProgress > 0) {
      const maxIdx = Math.max(
        1,
        Math.floor(revealProgress * (SAMPLE_COUNT - 1))
      );
      ctx.strokeStyle = "#E05A47";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let i = 0; i <= maxIdx; i++) {
        const x = sampleToX(i);
        const y = valueToY(trueSamples[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Point final animé
      ctx.fillStyle = "#E05A47";
      ctx.beginPath();
      ctx.arc(sampleToX(maxIdx), valueToY(trueSamples[maxIdx]), 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [currentDs, userSamples, trueSamples, revealProgress, plotH, plotW, sampleToX, valueToY]);

  const applyPointerAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || phase !== "drawing") return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((clientX - rect.left) / rect.width) * CANVAS_W;
    const cy = ((clientY - rect.top) / rect.height) * CANVAS_H;

    const rawIdx = Math.round(((cx - PAD.left) / plotW) * (SAMPLE_COUNT - 1));
    const idx = Math.max(0, Math.min(SAMPLE_COUNT - 1, rawIdx));
    const val = yToValue(cy);

    setUserSamples((prev) => {
      const next = [...prev];
      const prevIdx = lastSampleIdxRef.current;
      if (prevIdx !== null && prevIdx !== idx && prev[prevIdx] !== null) {
        const start = Math.min(prevIdx, idx);
        const end = Math.max(prevIdx, idx);
        const startVal = prevIdx < idx ? (prev[prevIdx] as number) : val;
        const endVal = prevIdx < idx ? val : (prev[prevIdx] as number);
        for (let i = start; i <= end; i++) {
          const t = end === start ? 1 : (i - start) / (end - start);
          next[i] = startVal + (endVal - startVal) * t;
        }
      } else {
        next[idx] = val;
      }
      next[0] = currentDs.points[0];
      return next;
    });
    lastSampleIdxRef.current = idx;
  };

  const filledCount = userSamples.filter((v) => v !== null).length;
  const canValidate = phase === "drawing" && filledCount >= SAMPLE_COUNT * 0.65;

  const handleValidate = () => {
    if (!canValidate || !currentDs) return;

    // Interpole les éventuels petits trous restants
    const completed = [...userSamples];
    let lastVal = currentDs.points[0];
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      if (completed[i] !== null) {
        lastVal = completed[i] as number;
      } else {
        completed[i] = lastVal;
      }
    }
    setUserSamples(completed);

    // Calcul de précision (0..100%)
    const range = Math.max(0.001, currentDs.yMax - currentDs.yMin);
    let totalAbsErr = 0;
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      totalAbsErr += Math.abs((completed[i] as number) - trueSamples[i]) / range;
    }
    const mae = totalAbsErr / SAMPLE_COUNT;
    const accuracyPct = Math.max(0, Math.min(100, Math.round((1 - mae * 2.1) * 100)));

    setTargetPct(accuracyPct);
    setPhase("revealing");

    const start = performance.now();
    const duration = 800; // 800ms exact
    const animateReveal = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setRevealProgress(eased);
      setDisplayPct(Math.round(accuracyPct * eased));
      if (t < 1) {
        requestAnimationFrame(animateReveal);
      } else {
        setPhase("revealed");
        setRoundDetails((prev) => [
          ...prev,
          {
            label: currentDs.title.slice(0, 26),
            score: Math.round((accuracyPct / 100) * 334),
            won: accuracyPct >= 65,
            metric: `${accuracyPct}%`,
          },
        ]);
      }
    };
    requestAnimationFrame(animateReveal);
  };

  const handleNextOrFinish = () => {
    if (roundIdx + 1 < TOTAL_ROUNDS) {
      const nextIdx = roundIdx + 1;
      setRoundIdx(nextIdx);
      resetRoundState(datasets[nextIdx]);
    } else {
      const avgPct = Math.round(
        roundDetails.reduce((sum, r) => {
          const n = parseInt(r.metric ?? "0", 10);
          return sum + (Number.isNaN(n) ? 0 : n);
        }, 0) / TOTAL_ROUNDS
      );
      const normalizedScore = Math.min(1000, avgPct * 10);
      const durationMs = Date.now() - startedAtRef.current;

      onComplete({
        gameId: EXTRAPLOT_CONFIG.id,
        mode,
        seed,
        normalizedScore,
        won: avgPct >= 60,
        durationMs,
        primaryMetric: `${avgPct}% précision`,
        sharePattern: roundDetails
          .map((r) => (r.won ? "📈" : "📉"))
          .join(" "),
        answerRevealed: `Précision moyenne : ${avgPct}%`,
        rounds: roundDetails,
        completedAt: new Date().toISOString(),
      });
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 text-[#181A1F]">
      {/* En-tête éditorial */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-lg border-2 border-[#181A1F] bg-white px-3 py-1 font-mono text-xs font-bold">
            COURBE {roundIdx + 1}/{TOTAL_ROUNDS}
          </span>
          {playerName ? (
            <span className="rounded-lg border border-[#D8D3C8] bg-[#F0EEE7] px-2.5 py-1 text-xs font-semibold text-[#595E6B]">
              Tour de {playerName}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-4 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-[#1D4ED8]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1D4ED8]" />
            Votre tracé
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#E05A47]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E05A47]" />
            Réalité
          </span>
        </div>
      </div>

      {/* Titre du dataset */}
      <div className="rounded-2xl border-2 border-[#181A1F] bg-white p-5 shadow-[0_6px_0_0_#181A1F]">
        <h2 className="font-serif text-xl font-bold text-[#181A1F] sm:text-2xl">
          {currentDs.title}
        </h2>
        <p className="mt-1 text-xs text-[#595E6B]">
          Tracez la courbe de gauche ({currentDs.xStart}) à droite (
          {currentDs.xEnd}) directement sur le graphique.
        </p>

        {/* Canvas interactif */}
        <div className="mt-4 overflow-hidden rounded-xl border border-[#D8D3C8]">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onPointerDown={(e) => {
              if (phase !== "drawing") return;
              isDrawingRef.current = true;
              lastSampleIdxRef.current = null;
              e.currentTarget.setPointerCapture(e.pointerId);
              applyPointerAt(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!isDrawingRef.current || phase !== "drawing") return;
              applyPointerAt(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              isDrawingRef.current = false;
              lastSampleIdxRef.current = null;
            }}
            onPointerCancel={() => {
              isDrawingRef.current = false;
              lastSampleIdxRef.current = null;
            }}
            className="block aspect-[680/320] w-full cursor-crosshair touch-none select-none"
          />
        </div>

        {/* Actions & Résultat */}
        <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          {phase === "drawing" ? (
            <>
              <button
                type="button"
                onClick={() => resetRoundState(currentDs)}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#D8D3C8] bg-[#F9F8F4] px-3.5 py-2 text-xs font-semibold text-[#595E6B] hover:border-[#181A1F] hover:text-[#181A1F]"
              >
                <Eraser size={14} />
                <span>Effacer le trait</span>
              </button>

              <button
                type="button"
                disabled={!canValidate}
                onClick={handleValidate}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#181A1F] bg-[#1D4ED8] px-5 py-2.5 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#1E3A8A] active:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Check size={16} />
                <span>
                  {canValidate
                    ? "Valider ma courbe"
                    : "Tracez jusqu'à droite"}
                </span>
              </button>
            </>
          ) : (
            <>
              <div>
                <p className="font-mono text-2xl font-bold text-[#1D4ED8]">
                  {displayPct}%{" "}
                  <span className="text-xs font-medium text-[#595E6B]">
                    de précision
                  </span>
                </p>
                {phase === "revealed" ? (
                  <p className="mt-0.5 text-xs text-[#595E6B]">
                    {currentDs.note} (score : {targetPct}%)
                  </p>
                ) : null}
              </div>

              {phase === "revealed" ? (
                <button
                  type="button"
                  onClick={handleNextOrFinish}
                  className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#181A1F] bg-[#181A1F] px-5 py-2.5 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#4B5563] active:translate-y-[2px]"
                >
                  <span>
                    {roundIdx + 1 < TOTAL_ROUNDS
                      ? "Courbe suivante"
                      : "Voir le bilan"}
                  </span>
                  <ArrowRight size={15} />
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
