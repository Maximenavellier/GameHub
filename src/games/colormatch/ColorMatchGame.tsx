"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Check, Palette } from "lucide-react";
import type { GameProps, RoundDetail } from "@/types/game";
import { createPRNG } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import { COLORMATCH_CONFIG } from "./config";

interface HslColor {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
  code: string;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0,
    g = 0,
    b = 0;

  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

function hslToHex(h: number, s: number, l: number): string {
  const [r, g, b] = hslToRgb(h, s, l);
  return (
    "#" +
    [r, g, b]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

/** Précision colorimétrique perceptuelle (redmean RGB distance -> 0..100%) */
function computeColorAccuracy(a: HslColor, b: { h: number; s: number; l: number }): number {
  const [r1, g1, b1] = hslToRgb(a.h, a.s, a.l);
  const [r2, g2, b2] = hslToRgb(b.h, b.s, b.l);
  const rMean = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const dist = Math.sqrt(
    (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db
  );
  // Distance max théorique ~ 765
  return Math.max(0, Math.min(100, Math.round((1 - dist / 460) * 100)));
}

function generateTargets(seed: string, count: number): HslColor[] {
  const rng = createPRNG(`colormatch:${seed}`);
  return Array.from({ length: count }, (_, i) => {
    const h = Math.floor(rng() * 360);
    const s = 35 + Math.floor(rng() * 56); // 35..90
    const l = 28 + Math.floor(rng() * 44); // 28..71
    return {
      h,
      s,
      l,
      code: `GH-${100 + i * 17 + (h % 80)} C`,
    };
  });
}

export function ColorMatchGame({
  seed,
  mode,
  roundCount = 5,
  playerName,
  onComplete,
}: GameProps) {
  const totalRounds = roundCount;
  const targets = useMemo(() => generateTargets(seed, totalRounds), [seed, totalRounds]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [hue, setHue] = useState(180);
  const [sat, setSat] = useState(55);
  const [light, setLight] = useState(50);
  const [revealed, setRevealed] = useState(false);
  const [lastAccuracy, setLastAccuracy] = useState(0);
  const [roundDetails, setRoundDetails] = useState<RoundDetail[]>([]);

  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    setRoundIdx(0);
    setHue(180);
    setSat(55);
    setLight(50);
    setRevealed(false);
    setLastAccuracy(0);
    setRoundDetails([]);
    startedAtRef.current = Date.now();
  }, [seed]);

  const target = targets[roundIdx];
  const targetHex = hslToHex(target.h, target.s, target.l);
  const userHex = hslToHex(hue, sat, light);

  const handleValidate = () => {
    if (revealed) return;
    const acc = computeColorAccuracy(target, { h: hue, s: sat, l: light });
    if (acc >= 80) {
      sfx.playSuccess();
    } else if (acc >= 55) {
      sfx.playPop();
    } else {
      sfx.playError();
    }
    setLastAccuracy(acc);
    setRevealed(true);
    setRoundDetails((prev) => [
      ...prev,
      {
        label: `Nuance ${roundIdx + 1} (${targetHex})`,
        score: Math.round((acc / 100) * (1000 / totalRounds)),
        won: acc >= 80,
        metric: `${acc}%`,
      },
    ]);
  };

  const handleNextOrFinish = () => {
    if (roundIdx + 1 < totalRounds) {
      setRoundIdx((i) => i + 1);
      setHue(180);
      setSat(55);
      setLight(50);
      setRevealed(false);
      setLastAccuracy(0);
    } else {
      const avgAcc = Math.round(
        roundDetails.reduce((s, r) => s + parseInt(r.metric ?? "0", 10), 0) /
          totalRounds
      );
      const normalizedScore = Math.min(1000, avgAcc * 10);
      const durationMs = Date.now() - startedAtRef.current;

      onComplete({
        gameId: COLORMATCH_CONFIG.id,
        mode,
        seed,
        normalizedScore,
        won: avgAcc >= 75,
        durationMs,
        primaryMetric: `${avgAcc}% précision`,
        sharePattern: roundDetails
          .map((r) => {
            const p = parseInt(r.metric ?? "0", 10);
            return p >= 90 ? "🎨" : p >= 75 ? "🟢" : "🟡";
          })
          .join(" "),
        answerRevealed: `Précision colorimétrique moyenne : ${avgAcc}%`,
        rounds: roundDetails,
        roundCount: totalRounds,
        completedAt: new Date().toISOString(),
      });
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 text-[#181A1F]">
      {/* Barre Pantone */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#181A1F] bg-white px-3 py-1 font-mono text-xs font-bold">
          <Palette size={13} />
          NUANCE {roundIdx + 1}/{totalRounds}
        </span>

        {playerName ? (
          <span className="rounded-lg border border-[#D4D4CE] bg-[#ECECE8] px-2.5 py-1 text-xs font-semibold">
            Tour de {playerName}
          </span>
        ) : null}
      </div>

      {/* Deux cartes Pantone qui se rapprochent bord à bord à la validation */}
      <div className="flex items-stretch justify-center">
        <motion.div
          animate={{ gap: revealed ? "0px" : "24px" }}
          transition={{ type: "spring", stiffness: 220, damping: 24 }}
          className="flex w-full max-w-lg items-stretch justify-center"
        >
          {/* Carte Cible */}
          <div
            className={`flex-1 overflow-hidden border-2 border-[#181A1F] bg-white shadow-[0_6px_0_0_#181A1F] transition-all ${
              revealed ? "rounded-l-2xl border-r-0" : "rounded-2xl"
            }`}
          >
            <div
              className="h-40 w-full sm:h-48"
              style={{ backgroundColor: targetHex }}
            />
            <div className="p-3.5">
              <p className="font-display text-xs font-bold uppercase tracking-wider text-[#181A1F]">
                PANTONE CIBLE
              </p>
              <p className="mt-0.5 font-mono text-xs text-[#6B7280]">
                {revealed ? targetHex : target.code}
              </p>
            </div>
          </div>

          {/* Carte Joueur */}
          <div
            className={`flex-1 overflow-hidden border-2 border-[#181A1F] bg-white shadow-[0_6px_0_0_#181A1F] transition-all ${
              revealed ? "rounded-r-2xl" : "rounded-2xl"
            }`}
          >
            <div
              className="h-40 w-full sm:h-48"
              style={{ backgroundColor: userHex }}
            />
            <div className="p-3.5">
              <p className="font-display text-xs font-bold uppercase tracking-wider text-[#181A1F]">
                VOTRE TEINTE
              </p>
              <p className="mt-0.5 font-mono text-xs text-[#6B7280]">
                {userHex}
              </p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Sliders HSL tactiles */}
      <div className="rounded-2xl border-2 border-[#181A1F] bg-white p-5 shadow-[0_5px_0_0_#181A1F]">
        <div className="space-y-4">
          {/* Teinte */}
          <div>
            <div className="mb-1.5 flex justify-between text-xs font-bold">
              <span>Teinte (H)</span>
              <span className="font-mono">{hue}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              disabled={revealed}
              value={hue}
              onChange={(e) => setHue(Number(e.target.value))}
              className="h-3 w-full cursor-pointer appearance-none rounded-full border border-[#181A1F]"
              style={{
                background:
                  "linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)",
              }}
            />
          </div>

          {/* Saturation */}
          <div>
            <div className="mb-1.5 flex justify-between text-xs font-bold">
              <span>Saturation (S)</span>
              <span className="font-mono">{sat}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              disabled={revealed}
              value={sat}
              onChange={(e) => setSat(Number(e.target.value))}
              className="h-3 w-full cursor-pointer appearance-none rounded-full border border-[#181A1F]"
              style={{
                background: `linear-gradient(to right, hsl(${hue}, 0%, ${light}%), hsl(${hue}, 100%, ${light}%))`,
              }}
            />
          </div>

          {/* Luminosité */}
          <div>
            <div className="mb-1.5 flex justify-between text-xs font-bold">
              <span>Luminosité (L)</span>
              <span className="font-mono">{light}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={90}
              disabled={revealed}
              value={light}
              onChange={(e) => setLight(Number(e.target.value))}
              className="h-3 w-full cursor-pointer appearance-none rounded-full border border-[#181A1F]"
              style={{
                background: `linear-gradient(to right, #111111, hsl(${hue}, ${sat}%, 50%), #ffffff)`,
              }}
            />
          </div>
        </div>

        {/* Validation ou Jauge de précision animée */}
        <div className="mt-5">
          {!revealed ? (
            <button
              type="button"
              onClick={handleValidate}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#181A1F] bg-[#181A1F] px-5 py-3 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#4B5563] active:translate-y-[2px]"
            >
              <Check size={16} />
              <span>Comparer les cartes Pantone</span>
            </button>
          ) : (
            <div className="space-y-3">
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-bold text-[#595E6B]">
                    Précision colorimétrique
                  </span>
                  <span className="font-mono text-xl font-bold text-[#181A1F]">
                    {lastAccuracy}%
                  </span>
                </div>
                <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full border border-[#181A1F] bg-[#ECECE8]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${lastAccuracy}%` }}
                    transition={{ duration: 0.65, ease: "easeOut" }}
                    className="h-full"
                    style={{
                      backgroundColor:
                        lastAccuracy >= 85
                          ? "#16803C"
                          : lastAccuracy >= 65
                            ? "#D97706"
                            : "#C82829",
                    }}
                  />
                </div>
              </div>

              <GameContinueBar
                label={
                  roundIdx + 1 < totalRounds
                    ? "Manche suivante"
                    : "Voir le score final"
                }
                summary={`Précision : ${lastAccuracy}% (${targetHex} vs ${userHex})`}
                tone="light"
                onContinue={handleNextOrFinish}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
