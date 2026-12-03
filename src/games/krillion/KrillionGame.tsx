"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Lightbulb, Sparkles, XCircle } from "lucide-react";
import type { GameProps, RoundDetail } from "@/types/game";
import { seededShuffle } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import puzzlesData from "./puzzles.json";
import { KRILLION_CONFIG } from "./config";
import { PixelTrack, type CarMood } from "./PixelTrack";

interface KrillionPuzzle {
  id: string;
  theme: string;
  clues: [string, string, string];
  choices: [string, string, string, string];
  answerIndex: number;
}

const ALL_PUZZLES = puzzlesData as KrillionPuzzle[];
const THEMES = [
  "Géographie",
  "Cinéma",
  "Histoire",
  "Sciences",
  "Sport",
  "Musique",
  "Gastronomie",
] as const;

const THEME_BADGE_COLORS: Record<string, string> = {
  Géographie: "#22C55E",
  Cinéma: "#F59E0B",
  Histoire: "#A855F7",
  Sciences: "#38BDF8",
  Sport: "#EF4444",
  Musique: "#EC4899",
  Gastronomie: "#FB923C",
};

/** Sélectionne N énigmes uniques (5 ou 10) en alternant les thèmes */
function pickThemePuzzles(seed: string, count: number): KrillionPuzzle[] {
  const orderedThemes = seededShuffle([...THEMES], `krillion-themes:${seed}`);
  const pools = new Map<string, KrillionPuzzle[]>();
  for (const theme of THEMES) {
    pools.set(
      theme,
      seededShuffle(
        ALL_PUZZLES.filter((p) => p.theme === theme),
        `krillion:${seed}:${theme}`
      )
    );
  }
  const picked: KrillionPuzzle[] = [];
  for (let i = 0; i < count; i++) {
    const theme = orderedThemes[i % orderedThemes.length];
    const pool = pools.get(theme) ?? [];
    const tier = Math.floor(i / orderedThemes.length);
    if (pool.length > 0) {
      picked.push(pool[tier % pool.length]);
    }
  }
  return picked;
}

export function KrillionGame({
  seed,
  mode,
  roundCount = 5,
  playerName,
  onComplete,
}: GameProps) {
  const puzzles = useMemo(
    () => pickThemePuzzles(seed, roundCount),
    [seed, roundCount]
  );

  const [roundIdx, setRoundIdx] = useState(0);
  const [clueLevel, setClueLevel] = useState(0); // 0 = indice 1, 1 = indice 2, 2 = indice 3
  const [eliminated, setEliminated] = useState<number[]>([]);
  const [roundResolved, setRoundResolved] = useState<null | {
    won: boolean;
    points: number;
    mood: CarMood;
  }>(null);
  const [totalPoints, setTotalPoints] = useState(0);
  const [trackProgress, setTrackProgress] = useState(0.05);
  const [carMood, setCarMood] = useState<CarMood>("idle");
  const [roundDetails, setRoundDetails] = useState<RoundDetail[]>([]);

  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    setRoundIdx(0);
    setClueLevel(0);
    setEliminated([]);
    setRoundResolved(null);
    setTotalPoints(0);
    setTrackProgress(0.05);
    setCarMood("idle");
    setRoundDetails([]);
    startedAtRef.current = Date.now();
  }, [seed]);

  const currentPuzzle = puzzles[roundIdx];
  const potentialPts =
    clueLevel === 0 ? 145 : clueLevel === 1 ? 100 : 65;

  const handleRevealNextClue = () => {
    if (roundResolved || clueLevel >= 2) return;
    setClueLevel((c) => Math.min(2, c + 1));
  };

  const handlePickChoice = (idx: number) => {
    if (roundResolved || eliminated.includes(idx) || !currentPuzzle) return;

    if (idx === currentPuzzle.answerIndex) {
      const penalty = eliminated.length * 35;
      const earned = Math.max(30, potentialPts - penalty);
      const isTurbo = clueLevel === 0 && eliminated.length === 0;
      const mood: CarMood = isTurbo ? "turbo" : "cruise";
      const advance = isTurbo
        ? 0.84 / puzzles.length
        : 0.56 / puzzles.length;

      setRoundResolved({ won: true, points: earned, mood });
      setTotalPoints((p) => p + earned);
      setTrackProgress((p) => Math.min(0.88, p + advance));
      setCarMood(mood);
      if (isTurbo) {
        sfx.playBoost();
      } else {
        sfx.playPop();
      }
      setRoundDetails((prev) => [
        ...prev,
        {
          label: currentPuzzle.theme,
          score: earned,
          won: true,
          metric: isTurbo ? "TURBO" : `Indice ${clueLevel + 1}`,
        },
      ]);
    } else {
      sfx.playError();
      const nextElim = [...eliminated, idx];
      setEliminated(nextElim);

      // Au bout de 2 erreurs dans la même manche : flop / calage moteur !
      if (nextElim.length >= 2) {
        setRoundResolved({ won: false, points: 0, mood: "stall" });
        setCarMood("stall");
        setRoundDetails((prev) => [
          ...prev,
          {
            label: currentPuzzle.theme,
            score: 0,
            won: false,
            metric: "Calé",
          },
        ]);
      } else {
        // 1re erreur : débloque automatiquement l'indice suivant si disponible + petite secousse
        setCarMood("stall");
        setTimeout(() => setCarMood("idle"), 550);
        if (clueLevel < 2) setClueLevel((c) => c + 1);
      }
    }
  };

  const handleNextOrFinish = () => {
    if (roundIdx + 1 < puzzles.length) {
      setRoundIdx((i) => i + 1);
      setClueLevel(0);
      setEliminated([]);
      setRoundResolved(null);
      setCarMood("idle");
    } else {
      const normalizedScore = Math.min(
        1000,
        Math.round((totalPoints / Math.max(1, puzzles.length * 145)) * 1000)
      );
      const durationMs = Date.now() - startedAtRef.current;
      const wins = roundDetails.filter((r) => r.won).length;

      onComplete({
        gameId: KRILLION_CONFIG.id,
        mode,
        seed,
        normalizedScore,
        won: wins >= Math.ceil(puzzles.length * 0.55),
        durationMs,
        primaryMetric: `${wins}/${puzzles.length} manches`,
        sharePattern: roundDetails
          .map((r) => (r.metric === "TURBO" ? "🔥" : r.won ? "🏎️" : "💨"))
          .join(""),
        answerRevealed: `Score 16-bit : ${normalizedScore}/1000 (${wins}/${puzzles.length})`,
        rounds: roundDetails,
        roundCount,
        completedAt: new Date().toISOString(),
      });
    }
  };

  const themeColor =
    THEME_BADGE_COLORS[currentPuzzle.theme] ?? "#FACC15";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 text-[#F8FAFC]">
      {/* HUD 16-bit supérieur */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#FACC15] bg-[#1B213B] px-4 py-2.5 shadow-[0_4px_0_0_#0A0D1C]">
        <div className="flex items-center gap-2.5">
          <span
            className="rounded border-2 border-[#0A0D1C] px-2.5 py-0.5 font-pixel text-[11px] text-[#0A0D1C]"
            style={{ backgroundColor: themeColor }}
          >
            {currentPuzzle.theme}
          </span>
          <span className="font-mono text-xs font-bold text-[#CBD5E1]">
            MANCHE {roundIdx + 1}/{puzzles.length}
          </span>
          {playerName ? (
            <span className="rounded border border-[#38BDF8] bg-[#38BDF8]/15 px-2 py-0.5 font-mono text-[11px] text-[#38BDF8]">
              {playerName}
            </span>
          ) : null}
        </div>

        <span className="font-pixel text-xs text-[#FACC15]">
          {totalPoints} PTS
        </span>
      </div>

      {/* Carte d'énigme 16-bit */}
      <div className="rounded-xl border-2 border-[#3A4574] bg-[#1B213B] p-5 shadow-[0_6px_0_0_#0A0D1C]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-pixel text-[10px] text-[#38BDF8]">
            INDICES ({clueLevel + 1}/3) • GAIN : +{potentialPts} PTS
          </span>

          {!roundResolved && clueLevel < 2 ? (
            <button
              type="button"
              onClick={handleRevealNextClue}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-2 border-[#FACC15] bg-[#252D4F] px-3 py-1 font-mono text-xs font-bold text-[#FACC15] shadow-[0_2px_0_0_#0A0D1C] active:translate-y-[1px]"
            >
              <Lightbulb size={13} />
              <span>Indice suivant</span>
            </button>
          ) : null}
        </div>

        {/* Liste des indices débloqués */}
        <div className="space-y-2">
          {currentPuzzle.clues.slice(0, clueLevel + 1).map((clue, i) => (
            <div
              key={i}
              className="rounded-lg border-2 border-[#2D3761] bg-[#121629] px-3.5 py-2.5 font-mono text-xs leading-relaxed text-[#E2E8F0] sm:text-sm"
            >
              <span className="mr-2 font-pixel text-[10px] text-[#FACC15]">
                #{i + 1}
              </span>
              {clue}
            </div>
          ))}
        </div>

        {/* 4 boutons biseautés pixel-art */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {currentPuzzle.choices.map((choice, idx) => {
            const isElim = eliminated.includes(idx);
            const isCorrectReveal =
              Boolean(roundResolved) && idx === currentPuzzle.answerIndex;

            return (
              <button
                key={`${choice}-${idx}`}
                type="button"
                disabled={Boolean(roundResolved) || isElim}
                onClick={() => handlePickChoice(idx)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border-2 px-4 py-3 text-left font-display text-sm font-bold transition-transform active:translate-y-[2px] disabled:cursor-not-allowed ${
                  isCorrectReveal
                    ? "border-[#4ADE80] bg-[#166534] text-white shadow-[0_4px_0_0_#0D3D20]"
                    : isElim
                      ? "border-[#7F1D1D] bg-[#2D141C] text-[#FCA5A5] line-through opacity-75"
                      : "border-[#5B689E] bg-[#252D4F] text-white shadow-[0_4px_0_0_#0B0E1D] hover:border-[#FACC15] hover:bg-[#2F3963]"
                }`}
              >
                <span>{choice}</span>
                {isCorrectReveal ? (
                  <Sparkles size={15} className="shrink-0 text-[#FACC15]" />
                ) : isElim ? (
                  <XCircle size={15} className="shrink-0 text-[#F87171]" />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Bouton manche suivante */}
        {roundResolved ? (
          <div className="mt-4">
            <GameContinueBar
              label={
                roundIdx + 1 < puzzles.length
                  ? "Manche suivante"
                  : "Voir le score final"
              }
              summary={
                roundResolved.won
                  ? `Bravo ! +${roundResolved.points} pts${roundResolved.mood === "turbo" ? " (TURBO !)" : ""}`
                  : `Raté ! La réponse était « ${currentPuzzle.choices[currentPuzzle.answerIndex]} ».`
              }
              tone="pixel"
              onContinue={handleNextOrFinish}
            />
          </div>
        ) : null}
      </div>

      {/* Piste animée 16-bit en bas de l'écran */}
      <PixelTrack
        progress={trackProgress}
        mood={carMood}
        roundLabel={`MANCHE ${roundIdx + 1}/${puzzles.length}`}
      />
    </div>
  );
}
