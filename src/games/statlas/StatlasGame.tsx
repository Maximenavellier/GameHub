"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Heart, RotateCw, Search, Sparkles } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import { seededPick, seededShuffle } from "@/lib/seed";
import datasetsData from "./datasets.json";
import { STATLAS_CONFIG } from "./config";
import { StatlasGlobe3D } from "./StatlasGlobe3D";

interface StatlasDataset {
  id: string;
  title: string;
  category: string;
  note: string;
  values: Record<string, number>;
}

const ALL_DATASETS = datasetsData as unknown as StatlasDataset[];
const MAX_ATTEMPTS = 3;

export function StatlasGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const targetDataset = useMemo(
    () => seededPick(ALL_DATASETS, `statlas:${seed}`),
    [seed]
  );

  // 6 choix (la bonne statistique + 5 distracteurs déterministes)
  const sixChoices = useMemo(() => {
    const others = seededShuffle(
      ALL_DATASETS.filter((d) => d.id !== targetDataset.id),
      `statlas-choices:${seed}`
    ).slice(0, 5);
    return seededShuffle([targetDataset, ...others], `statlas-order:${seed}`);
  }, [targetDataset, seed]);

  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [hovered, setHovered] = useState<{ name: string; value: number } | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [finished, setFinished] = useState(false);
  const [won, setWon] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [shakeLives, setShakeLives] = useState(false);

  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    setWrongIds([]);
    setHovered(null);
    setSearchQuery("");
    setFinished(false);
    setWon(false);
    setPendingResult(null);
    setShakeLives(false);
    startedAtRef.current = Date.now();
  }, [seed]);

  const attemptsLeft = MAX_ATTEMPTS - wrongIds.length;

  const displayedChoices = useMemo(() => {
    const q = searchQuery
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    if (!q) return sixChoices;
    return ALL_DATASETS.filter((d) =>
      d.title
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .includes(q)
    ).slice(0, 6);
  }, [searchQuery, sixChoices]);

  const handleGuess = (choice: StatlasDataset) => {
    if (finished || wrongIds.includes(choice.id)) return;

    const isMatch = choice.id === targetDataset.id;
    const totalAttempts = wrongIds.length + 1;

    if (isMatch) {
      sfx.playBoost();
      setWon(true);
      setFinished(true);
      const scoreByTry = [1000, 720, 460];
      const score = scoreByTry[totalAttempts - 1] ?? 460;
      const durationMs = Date.now() - startedAtRef.current;

      setPendingResult({
        gameId: STATLAS_CONFIG.id,
        mode,
        seed,
        normalizedScore: score,
        won: true,
        durationMs,
        primaryMetric: `${totalAttempts}/${MAX_ATTEMPTS} essais`,
        tieBreaker: totalAttempts,
        sharePattern: `${"🟥".repeat(wrongIds.length)}🟩`,
        answerRevealed: targetDataset.title,
        rounds: [
          {
            label: "Statlas 3D",
            score,
            won: true,
            metric: `${totalAttempts}/${MAX_ATTEMPTS}`,
          },
        ],
        completedAt: new Date().toISOString(),
      });
    } else {
      sfx.playError();
      const nextWrong = [...wrongIds, choice.id];
      setWrongIds(nextWrong);
      setShakeLives(true);
      setTimeout(() => setShakeLives(false), 380);

      if (nextWrong.length >= MAX_ATTEMPTS) {
        setFinished(true);
        const durationMs = Date.now() - startedAtRef.current;
        setPendingResult({
          gameId: STATLAS_CONFIG.id,
          mode,
          seed,
          normalizedScore: 0,
          won: false,
          durationMs,
          primaryMetric: "Échec (0/3)",
          tieBreaker: MAX_ATTEMPTS + 1,
          sharePattern: "🟥🟥🟥",
          answerRevealed: targetDataset.title,
          rounds: [
            {
              label: "Statlas 3D",
              score: 0,
              won: false,
              metric: "X/3",
            },
          ],
          completedAt: new Date().toISOString(),
        });
      }
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 text-[#F3F4F6]">
      {/* Barre HUD rétro arcade */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#22C55E] bg-[#191C2B] px-4 py-2.5 shadow-[0_4px_0_0_#0A0C14]">
        <div className="flex items-center gap-2.5">
          <span className="font-pixel text-xs text-[#22C55E]">
            STATLAS 3D
          </span>
          {playerName ? (
            <span className="rounded border border-[#38BDF8] bg-[#38BDF8]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#38BDF8]">
              {playerName}
            </span>
          ) : null}
        </div>

        {/* Barre d'essais rétro avec secousse sur erreur */}
        <motion.div
          animate={shakeLives ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
          transition={{ duration: 0.34 }}
          className="flex items-center gap-1.5"
        >
          <span className="mr-1 font-pixel text-[10px] text-[#9CA3AF]">
            ESSAIS
          </span>
          {Array.from({ length: MAX_ATTEMPTS }).map((_, idx) => {
            const alive = idx < attemptsLeft;
            return (
              <span
                key={idx}
                className={`inline-flex h-6 w-6 items-center justify-center rounded border-2 ${
                  alive
                    ? "border-[#F43F5E] bg-[#F43F5E]/20 text-[#F43F5E]"
                    : "border-[#374151] bg-[#11131D] text-[#374151]"
                }`}
              >
                <Heart size={12} fill={alive ? "currentColor" : "none"} />
              </span>
            );
          })}
        </motion.div>
      </div>

      {/* Conteneur Globe 3D + Tooltip pays survolé + Auto-rotation + Légende */}
      <div className="relative overflow-hidden rounded-xl border-2 border-[#3A415C] bg-[#0B0E17] shadow-[0_6px_0_0_#070910]">
        <StatlasGlobe3D
          values={targetDataset.values}
          datasetKey={`${seed}-${targetDataset.id}`}
          celebrate={won}
          autoRotate={autoRotate}
          onHoverCountry={setHovered}
        />

        {/* Bouton discret Auto-rotation */}
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className={`absolute right-3 top-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold transition-colors ${
            autoRotate
              ? "border-[#22C55E] bg-[#166534]/90 text-white"
              : "border-[#3A415C] bg-[#11131D]/90 text-[#CBD5E1] hover:border-[#22C55E]"
          }`}
        >
          <RotateCw size={12} />
          <span>Auto-rotation : {autoRotate ? "ON" : "OFF"}</span>
        </button>

        {/* Tooltip pays survolé */}
        <div className="pointer-events-none absolute left-3 top-3">
          {hovered ? (
            <div className="rounded-lg border-2 border-[#FACC15] bg-[#11131D]/95 px-3 py-1.5 shadow-[0_3px_0_0_#000]">
              <p className="font-pixel text-xs text-[#FACC15]">
                {hovered.name}
              </p>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-2 w-24 overflow-hidden rounded-sm border border-[#374151] bg-[#1F2437]">
                  <div
                    className="h-full bg-[#22C55E]"
                    style={{ width: `${Math.max(4, hovered.value)}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] text-[#D1D5DB]">
                  {hovered.value > 0 ? `Indice ${hovered.value}` : "Faible / N/A"}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-[#3A415C] bg-[#11131D]/85 px-2.5 py-1 font-mono text-[11px] text-[#9CA3AF]">
              Glissez pour tourner • Survolez un pays
            </div>
          )}
        </div>

        {/* Légende couleurs rétro */}
        <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-lg border border-[#3A415C] bg-[#11131D]/90 px-2.5 py-1 font-mono text-[10px] text-[#CBD5E1]">
          <span>Bas</span>
          <span className="h-2.5 w-3 rounded-[2px] bg-[#06B6D4]" />
          <span className="h-2.5 w-3 rounded-[2px] bg-[#22C55E]" />
          <span className="h-2.5 w-3 rounded-[2px] bg-[#FACC15]" />
          <span className="h-2.5 w-3 rounded-[2px] bg-[#F97316]" />
          <span className="h-2.5 w-3 rounded-[2px] bg-[#F43F5E]" />
          <span>Max</span>
        </div>

        {/* Bandeau victoire arcade */}
        {won ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-12 flex justify-center">
            <div className="inline-flex items-center gap-2 rounded-lg border-2 border-[#FACC15] bg-[#11131D]/95 px-4 py-2 font-pixel text-xs text-[#FACC15] shadow-[0_4px_0_0_#000]">
              <Sparkles size={14} />
              <span>TROUVÉ : {targetDataset.title}</span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Zone de réponse : recherche libre OU 6 choix arcade */}
      <div className="rounded-xl border-2 border-[#3A415C] bg-[#191C2B] p-4 shadow-[0_5px_0_0_#0A0C14]">
        <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <p className="font-pixel text-xs text-[#F3F4F6]">
            QUELLE EST LA STATISTIQUE SECRÈTE ?
          </p>
          <div className="relative w-full sm:w-64">
            <Search
              size={14}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
            />
            <input
              type="text"
              value={searchQuery}
              disabled={finished}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrer ou saisir librement..."
              className="w-full rounded-lg border-2 border-[#3A415C] bg-[#11131D] py-1.5 pl-8 pr-3 font-mono text-xs text-white placeholder:text-[#6B7280] focus:border-[#22C55E] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {displayedChoices.map((choice) => {
            const isWrong = wrongIds.includes(choice.id);
            const isCorrectReveal = finished && choice.id === targetDataset.id;
            return (
              <button
                key={choice.id}
                type="button"
                disabled={finished || isWrong}
                onClick={() => handleGuess(choice)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border-2 px-3.5 py-2.5 text-left font-mono text-xs font-bold transition-transform active:translate-y-[1px] disabled:cursor-not-allowed ${
                  isCorrectReveal
                    ? "border-[#22C55E] bg-[#166534] text-white shadow-[0_3px_0_0_#0D3D20]"
                    : isWrong
                      ? "border-[#7F1D1D] bg-[#2A151B] text-[#F87171] line-through opacity-75"
                      : "border-[#3A415C] bg-[#23283D] text-[#F3F4F6] shadow-[0_3px_0_0_#0D101A] hover:border-[#22C55E] hover:bg-[#2A314A]"
                }`}
              >
                <span>{choice.title}</span>
                <span className="shrink-0 rounded bg-[#11131D]/70 px-1.5 py-0.5 text-[10px] text-[#9CA3AF]">
                  {choice.category}
                </span>
              </button>
            );
          })}
        </div>

        {finished ? (
          <p className="mt-3 rounded-lg border border-[#22C55E]/40 bg-[#11131D] px-3 py-2 font-mono text-xs text-[#D1D5DB]">
            <strong className="text-[#22C55E]">{targetDataset.title} :</strong>{" "}
            {targetDataset.note}
          </p>
        ) : null}
      </div>

      {pendingResult ? (
        <GameContinueBar
          tone="pixel"
          label={continueLabel ?? "Voir le score final"}
          summary={
            pendingResult.won
              ? `TROUVÉ : ${targetDataset.title}`
              : `LA RÉPONSE ÉTAIT : ${targetDataset.title}`
          }
          subtext={targetDataset.note}
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}
    </div>
  );
}
