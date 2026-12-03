"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, Flag, Lightbulb } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import { pickMovieForSeed } from "@/games/cinema-shared/tmdb";
import type { CinemaMovie } from "@/games/cinema-shared/types";
import { MovieAutocomplete } from "@/games/cinema-shared/MovieAutocomplete";
import { TicketBadge } from "@/games/cinema-shared/TicketBadge";
import { VictoryClap } from "@/games/cinema-shared/VictoryClap";
import { CINE_DEDUCTION_CONFIG } from "./config";
import {
  buildDeductionSharePattern,
  compareMovieGuess,
  computeDeductionScore,
  MAX_DEDUCTION_ATTEMPTS,
  type GuessRow,
  type MatchLevel,
} from "./engine";

function cellStyle(level: MatchLevel): string {
  if (level === "exact") {
    return "border-[#22994D] bg-[#166534]/80 text-white shadow-[0_3px_0_0_#0D3D20]";
  }
  if (level === "close") {
    return "border-[#E09B2D] bg-[#9A5B0A]/85 text-white shadow-[0_3px_0_0_#5C3605]";
  }
  return "border-[#363B4B] bg-[#1E212B] text-[#B5BAC9] shadow-[0_3px_0_0_#0F1117]";
}

export function CineDeductionGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const targetMovie = useMemo(
    () => pickMovieForSeed(seed, "cine-deduction"),
    [seed]
  );

  const [rows, setRows] = useState<GuessRow[]>([]);
  const [finished, setFinished] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);
  const [showClap, setShowClap] = useState(false);
  const [showClue, setShowClue] = useState(false);
  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    setRows([]);
    setFinished(false);
    setPendingResult(null);
    setShowClap(false);
    setShowClue(false);
    startedAtRef.current = Date.now();
  }, [seed]);

  const guessedIds = useMemo(
    () => new Set(rows.map((r) => r.movie.id)),
    [rows]
  );

  const finishGame = (won: boolean, finalRows: GuessRow[]) => {
    setFinished(true);
    const durationMs = Date.now() - startedAtRef.current;
    const score = computeDeductionScore(won, finalRows.length, durationMs, finalRows);

    const res: GameResult = {
      gameId: CINE_DEDUCTION_CONFIG.id,
      mode,
      seed,
      normalizedScore: score,
      won,
      durationMs,
      primaryMetric: won
        ? `${finalRows.length}/${MAX_DEDUCTION_ATTEMPTS} essais`
        : "Abandon / Échec",
      tieBreaker: won ? finalRows.length : MAX_DEDUCTION_ATTEMPTS + 1,
      sharePattern: buildDeductionSharePattern(finalRows),
      answerRevealed: `${targetMovie.title} (${targetMovie.year})`,
      rounds: [
        {
          label: "Ciné-Déduction",
          score,
          won,
          metric: won
            ? `${finalRows.length}/${MAX_DEDUCTION_ATTEMPTS}`
            : `X/${MAX_DEDUCTION_ATTEMPTS}`,
        },
      ],
      completedAt: new Date().toISOString(),
    };

    if (won) {
      sfx.playClap();
      setShowClap(true);
      setTimeout(() => {
        setShowClap(false);
        setPendingResult(res);
      }, 1300);
    } else {
      sfx.playError();
      setPendingResult(res);
    }
  };

  const handleSelectMovie = (movie: CinemaMovie) => {
    if (finished) return;
    const row = compareMovieGuess(movie, targetMovie);
    const nextRows = [row, ...rows];
    setRows(nextRows);

    if (row.isVictory) {
      finishGame(true, nextRows);
    } else if (nextRows.length >= MAX_DEDUCTION_ATTEMPTS) {
      finishGame(false, nextRows);
    } else {
      sfx.playFlip();
    }
  };

  const attemptsLeft = MAX_DEDUCTION_ATTEMPTS - rows.length;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#E0B04B]/60 to-transparent" />
      <VictoryClap visible={showClap} title={targetMovie.title} />

      {/* Bandeau ticket supérieur */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <TicketBadge tone="gold">
            ESSAI {Math.min(rows.length + 1, MAX_DEDUCTION_ATTEMPTS)} /{" "}
            {MAX_DEDUCTION_ATTEMPTS}
          </TicketBadge>
          {playerName ? (
            <TicketBadge tone="velvet">TOUR DE {playerName.toUpperCase()}</TicketBadge>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {rows.length >= 3 && !finished ? (
            <button
              type="button"
              onClick={() => setShowClue((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E0B04B]/60 bg-[#E0B04B]/10 px-2.5 py-1 text-xs font-semibold text-[#F2CB6B] hover:bg-[#E0B04B]/20"
            >
              <Lightbulb size={13} />
              <span>{showClue ? "Masquer l'indice" : "Indice synopsis"}</span>
            </button>
          ) : null}

          {!finished && rows.length > 0 ? (
            <button
              type="button"
              onClick={() => finishGame(false, rows)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#353948] bg-[#191B22] px-2.5 py-1 text-xs font-medium text-[#9CA3B5] hover:border-[#B82538] hover:text-[#FF8A97]"
            >
              <Flag size={12} />
              <span>Abandonner</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Indice synopsis débloqué à partir du 3e essai */}
      {showClue ? (
        <div className="rounded-xl border border-[#E0B04B]/50 bg-[#1B1A15] px-4 py-2.5 text-sm text-[#F2D99B]">
          <strong className="font-mono text-xs uppercase tracking-wider text-[#E0B04B]">
            Synopsis :{" "}
          </strong>
          {targetMovie.clue}
        </div>
      ) : null}

      {/* Barre de recherche autocomplétion */}
      <div className="mx-auto w-full max-w-xl">
        <MovieAutocomplete
          onSelect={handleSelectMovie}
          excludeIds={guessedIds}
          disabled={finished}
          placeholder={`Proposez un film (${attemptsLeft} essai${attemptsLeft > 1 ? "s" : ""} restant${attemptsLeft > 1 ? "s" : ""})...`}
        />
      </div>

      {/* Légende compacte */}
      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-[#9CA3B5]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-[#166534] border border-[#22994D]" />
          Exact
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-[#9A5B0A] border border-[#E09B2D]" />
          Proche / Partiel
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-[#1E212B] border border-[#363B4B]" />
          Faux
        </span>
      </div>

      {/* Tableau des essais */}
      {rows.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-[#2C303D] bg-[#161820]/70 px-6 py-10 text-center">
          <p className="font-cinema text-2xl tracking-wider text-[#E0B04B]">
            SÉANCE OUVERTE
          </p>
          <p className="mt-1 text-sm text-[#9CA3B5]">
            Choisissez un premier film culte dans la barre ci-dessus pour
            comparer année, genres, réalisateur, durée, note et pays.
          </p>
        </div>
      ) : (
        <div className="space-y-3 overflow-x-auto pb-2">
          {/* En-têtes colonnes (desktop) */}
          <div className="hidden min-w-[680px] grid-cols-[1.25fr_repeat(6,1fr)] gap-2 px-1 text-center font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8C93A6] sm:grid">
            <span className="text-left">Film</span>
            <span>Année</span>
            <span>Genres</span>
            <span>Réalisateur</span>
            <span>Durée</span>
            <span>Note</span>
            <span>Pays</span>
          </div>

          {rows.map((row) => (
            <div
              key={row.movie.id}
              className="grid min-w-[680px] grid-cols-[1.25fr_repeat(6,1fr)] items-stretch gap-2"
            >
              {/* Titre du film proposé */}
              <div className="flex flex-col justify-center rounded-xl border-2 border-[#353948] bg-[#191B22] px-3 py-2.5">
                <span className="line-clamp-2 font-display text-xs font-bold leading-snug text-[#F4F2EC]">
                  {row.movie.title}
                </span>
              </div>

              {/* 6 cartes comparatives avec retournement 3D séquentiel + shake sur gris */}
              {row.cells.map((cell, cIdx) => {
                const isWrong = cell.level === "wrong";
                return (
                  <motion.div
                    key={cell.key}
                    initial={{ rotateY: 90, opacity: 0 }}
                    animate={
                      isWrong
                        ? {
                            rotateY: 0,
                            opacity: 1,
                            x: [0, -4, 4, -2, 0],
                          }
                        : { rotateY: 0, opacity: 1 }
                    }
                    transition={{
                      rotateY: {
                        delay: cIdx * 0.11,
                        duration: 0.34,
                        ease: "easeOut",
                      },
                      opacity: { delay: cIdx * 0.11, duration: 0.2 },
                      x: isWrong
                        ? { delay: cIdx * 0.11 + 0.32, duration: 0.28 }
                        : undefined,
                    }}
                    className={`flex flex-col items-center justify-center rounded-xl border-2 px-2 py-2.5 text-center ${cellStyle(
                      cell.level
                    )}`}
                  >
                    <span className="mb-0.5 font-mono text-[10px] uppercase opacity-75 sm:hidden">
                      {cell.label}
                    </span>
                    <div className="flex items-center justify-center gap-1">
                      <span className="line-clamp-2 text-xs font-bold leading-tight">
                        {cell.value}
                      </span>
                      {cell.direction === "higher" ? (
                        <ArrowUp size={14} className="shrink-0" aria-label="Plus élevé" />
                      ) : cell.direction === "lower" ? (
                        <ArrowDown size={14} className="shrink-0" aria-label="Plus bas" />
                      ) : null}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {pendingResult ? (
        <GameContinueBar
          tone="dark"
          label={continueLabel ?? "Voir le score final"}
          summary={
            pendingResult.won
              ? `Bravo ! ${targetMovie.title} (${targetMovie.year})`
              : `Réponse : ${targetMovie.title} (${targetMovie.year})`
          }
          subtext={`Réalisé par ${targetMovie.director} • ${targetMovie.country} • ${targetMovie.runtime} min`}
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}
    </div>
  );
}
