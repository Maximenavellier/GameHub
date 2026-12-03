"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Check, Clock, Flag, Zap } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { seededPick } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import gridsData from "./grids.json";
import { SPEEDQUIZ_CONFIG } from "./config";

interface QuizItem {
  display: string;
  hint?: string;
  aliases: string[];
}

interface SpeedQuizGrid {
  id: string;
  title: string;
  category: string;
  durationSec: number;
  items: QuizItem[];
}

const ALL_GRIDS = gridsData as SpeedQuizGrid[];

function normalizeAnswer(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Distance de Levenshtein pour la tolérance aux fautes de frappe */
function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  const curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function matchesItem(rawInput: string, item: QuizItem): boolean {
  const norm = normalizeAnswer(rawInput);
  if (norm.length < 2) return false;

  const candidates = [normalizeAnswer(item.display), ...item.aliases.map(normalizeAnswer)];
  for (const cand of candidates) {
    if (norm === cand) return true;
    const maxDist = cand.length >= 9 ? 2 : cand.length >= 5 ? 1 : 0;
    if (maxDist > 0 && Math.abs(norm.length - cand.length) <= maxDist) {
      if (levenshtein(norm, cand) <= maxDist) return true;
    }
  }
  return false;
}

export function SpeedQuizGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const grid = useMemo(() => seededPick(ALL_GRIDS, `speedquiz:${seed}`), [seed]);

  const [foundIndices, setFoundIndices] = useState<Set<number>>(new Set());
  const [lastFoundIdx, setLastFoundIdx] = useState<number | null>(null);
  const [inputVal, setInputVal] = useState("");
  const [timeLeft, setTimeLeft] = useState(grid.durationSec);
  const [finished, setFinished] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const startedAtRef = useRef<number>(Date.now());
  const completedRef = useRef(false);
  const foundCountRef = useRef(0);

  useEffect(() => {
    foundCountRef.current = foundIndices.size;
  }, [foundIndices]);

  useEffect(() => {
    setFoundIndices(new Set());
    setLastFoundIdx(null);
    setInputVal("");
    setTimeLeft(grid.durationSec);
    setFinished(false);
    setPendingResult(null);
    completedRef.current = false;
    startedAtRef.current = Date.now();
    setTimeout(() => inputRef.current?.focus(), 60);
  }, [grid, seed]);

  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);

  const finalize = useCallback(
    (foundCount: number, remainingSec: number) => {
      if (completedRef.current) return;
      completedRef.current = true;
      setFinished(true);

      const total = grid.items.length;
      const ratio = foundCount / Math.max(1, total);
      const timeBonus =
        foundCount === total
          ? Math.round((remainingSec / grid.durationSec) * 60)
          : 0;
      const normalizedScore = Math.min(
        1000,
        Math.round(ratio * 940) + timeBonus
      );
      const durationMs = Date.now() - startedAtRef.current;

      if (ratio >= 0.7) {
        sfx.playSuccess();
      } else {
        sfx.playError();
      }

      setPendingResult({
        gameId: SPEEDQUIZ_CONFIG.id,
        mode,
        seed,
        normalizedScore,
        won: ratio >= 0.7,
        durationMs,
        primaryMetric: `${foundCount}/${total} réponses`,
        sharePattern: `⚡ ${grid.title} : ${foundCount}/${total}`,
        answerRevealed: `${foundCount}/${total} sur « ${grid.title} »`,
        rounds: [
          {
            label: grid.title,
            score: normalizedScore,
            won: ratio >= 0.7,
            metric: `${foundCount}/${total}`,
          },
        ],
        completedAt: new Date().toISOString(),
      });
    },
    [grid, mode, seed]
  );

  // Compte à rebours
  useEffect(() => {
    if (finished) return;
    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timer);
          finalize(foundCountRef.current, 0);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [finished, finalize]);

  const handleInputChange = (val: string) => {
    if (finished) return;
    setInputVal(val);

    // Validation instantanée dès qu'un item correspond
    for (let i = 0; i < grid.items.length; i++) {
      if (foundIndices.has(i)) continue;
      if (matchesItem(val, grid.items[i])) {
        const nextSet = new Set(foundIndices);
        nextSet.add(i);
        setFoundIndices(nextSet);
        setLastFoundIdx(i);
        setInputVal("");
        sfx.playPop();

        if (nextSet.size === grid.items.length) {
          finalize(nextSet.size, timeLeft);
        }
        return;
      }
    }
  };

  const pctTime = (timeLeft / grid.durationSec) * 100;
  const isUrgent = !finished && timeLeft <= 15;
  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 text-[#111827]">
      {/* Tableau de bord plateau TV */}
      <div className="rounded-2xl border-2 border-[#1E3A8A] bg-white p-4 shadow-[0_6px_0_0_#1E3A8A] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#1E3A8A] bg-[#FACC15] px-2.5 py-0.5 font-display text-xs font-bold text-[#111827]">
              <Zap size={13} />
              {grid.category}
            </span>
            {playerName ? (
              <span className="rounded-lg border border-[#CBD5E1] bg-[#E8EEF8] px-2.5 py-0.5 text-xs font-semibold text-[#1E3A8A]">
                Tour de {playerName}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-sm font-bold text-[#1D4ED8]">
              {foundIndices.size} / {grid.items.length}
            </span>

            <motion.span
              animate={isUrgent ? { scale: [1, 1.08, 1] } : { scale: 1 }}
              transition={
                isUrgent ? { repeat: Infinity, duration: 0.7 } : undefined
              }
              className={`inline-flex items-center gap-1 rounded-lg border-2 px-2.5 py-0.5 font-mono text-sm font-bold ${
                isUrgent
                  ? "border-[#DC2626] bg-[#FEE2E2] text-[#DC2626]"
                  : "border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]"
              }`}
            >
              <Clock size={14} />
              {mins}:{String(secs).padStart(2, "0")}
            </motion.span>
          </div>
        </div>

        <h2 className="mt-2.5 font-display text-xl font-bold text-[#111827] sm:text-2xl">
          {grid.title}
        </h2>

        {/* Barre de chrono (pulse rouge sous 15s) */}
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full border border-[#CBD5E1] bg-[#E8EEF8]">
          <motion.div
            className={`h-full transition-all duration-500 ${
              isUrgent ? "bg-[#DC2626]" : "bg-[#1D4ED8]"
            }`}
            animate={isUrgent ? { opacity: [1, 0.45, 1] } : { opacity: 1 }}
            transition={
              isUrgent ? { repeat: Infinity, duration: 0.65 } : undefined
            }
            style={{ width: `${pctTime}%` }}
          />
        </div>

        {/* Champ unique de saisie instantanée */}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            ref={inputRef}
            type="text"
            value={inputVal}
            disabled={finished}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="Tapez une réponse (validation automatique, fautes tolérées)..."
            autoComplete="off"
            className="flex-1 rounded-xl border-2 border-[#1E3A8A] bg-[#F8FAFC] px-4 py-3 font-display text-base font-semibold text-[#111827] placeholder:text-[#64748B] focus:bg-white focus:outline-none disabled:opacity-50"
          />

          {!finished ? (
            <button
              type="button"
              onClick={() => finalize(foundIndices.size, timeLeft)}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#CBD5E1] bg-[#F1F5F9] px-4 py-2.5 font-display text-xs font-bold text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626]"
            >
              <Flag size={14} />
              <span>Terminer</span>
            </button>
          ) : null}
        </div>
      </div>

      {pendingResult ? (
        <GameContinueBar
          label={continueLabel ?? "Voir le score final"}
          summary={`${pendingResult.primaryMetric} (${pendingResult.normalizedScore}/1000)`}
          subtext="Les réponses manquées sont affichées en rouge ci-dessous."
          tone="light"
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}

      {/* Grille des réponses */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
        {grid.items.map((item, idx) => {
          const isFound = foundIndices.has(idx);
          const isMissed = finished && !isFound;
          const isFresh = lastFoundIdx === idx;

          return (
            <motion.div
              key={`${item.display}-${idx}`}
              initial={false}
              animate={
                isFound && isFresh
                  ? { scale: [0.88, 1.07, 1] }
                  : { scale: 1 }
              }
              transition={{ duration: 0.26, ease: "easeOut" }}
              className={`flex min-h-[52px] items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-xs font-bold transition-colors ${
                isFound
                  ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D] shadow-[0_2px_0_0_#15803D]"
                  : isMissed
                    ? "border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]"
                    : "border-[#CBD5E1] bg-white text-[#64748B]"
              }`}
            >
              <div className="min-w-0">
                {item.hint ? (
                  <span className="block font-mono text-[10px] font-semibold opacity-75">
                    {item.hint}
                  </span>
                ) : null}
                <span className="block truncate font-display text-sm">
                  {isFound || isMissed ? item.display : `#${idx + 1}`}
                </span>
              </div>
              {isFound ? (
                <Check size={15} className="shrink-0 text-[#15803D]" />
              ) : null}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
