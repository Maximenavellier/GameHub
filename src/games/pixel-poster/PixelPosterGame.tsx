"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Eye, SkipForward, XCircle } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import type { CinemaMovie } from "@/games/cinema-shared/types";
import {
  enrichMovieWithTmdbMedia,
  pickMovieForSeed,
} from "@/games/cinema-shared/tmdb";
import { drawProceduralPoster } from "@/games/cinema-shared/proceduralArt";
import { MovieAutocomplete } from "@/games/cinema-shared/MovieAutocomplete";
import { TicketBadge } from "@/games/cinema-shared/TicketBadge";
import { VictoryClap } from "@/games/cinema-shared/VictoryClap";
import { PIXEL_POSTER_CONFIG } from "./config";

const PIXEL_STEPS = [32, 20, 12, 6, 3, 1] as const;
const MAX_ATTEMPTS = PIXEL_STEPS.length;
const CANVAS_W = 300;
const CANVAS_H = 440;

function computePixelScore(
  won: boolean,
  attemptsUsed: number,
  durationMs: number
): number {
  if (!won) return 0;
  const baseByAttempt = [960, 860, 740, 620, 500, 400];
  const base = baseByAttempt[attemptsUsed - 1] ?? 400;
  const speedBonus = Math.round(Math.max(0, 40 - durationMs / 4000));
  return Math.min(1000, base + speedBonus);
}

function renderPixelatedCanvas(
  source: HTMLCanvasElement,
  target: HTMLCanvasElement,
  blockSize: number
) {
  const ctx = target.getContext("2d");
  if (!ctx) return;
  const w = target.width;
  const h = target.height;

  ctx.clearRect(0, 0, w, h);

  if (blockSize <= 1.2) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(source, 0, 0, w, h);
    return;
  }

  const smallW = Math.max(1, Math.round(w / blockSize));
  const smallH = Math.max(1, Math.round(h / blockSize));

  const temp = document.createElement("canvas");
  temp.width = smallW;
  temp.height = smallH;
  const tctx = temp.getContext("2d");
  if (!tctx) return;

  tctx.imageSmoothingEnabled = true;
  tctx.drawImage(source, 0, 0, smallW, smallH);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(temp, 0, 0, smallW, smallH, 0, 0, w, h);
}

export function PixelPosterGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const baseMovie = useMemo(
    () => pickMovieForSeed(seed, "pixel-poster"),
    [seed]
  );

  const [movie, setMovie] = useState<CinemaMovie>(baseMovie);
  const [guesses, setGuesses] = useState<Array<{ title: string; skipped?: boolean; proximity: number }>>([]);
  const [guessedIds, setGuessedIds] = useState<Set<string>>(new Set());
  const [finished, setFinished] = useState(false);
  const [won, setWon] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);
  const [showClap, setShowClap] = useState(false);
  const [sourceVersion, setSourceVersion] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentBlockRef = useRef<number>(PIXEL_STEPS[0]);
  const startedAtRef = useRef<number>(Date.now());

  // Reset sur changement de seed
  useEffect(() => {
    setMovie(baseMovie);
    setGuesses([]);
    setGuessedIds(new Set());
    setFinished(false);
    setWon(false);
    setPendingResult(null);
    setShowClap(false);
    currentBlockRef.current = PIXEL_STEPS[0];
    startedAtRef.current = Date.now();

    let cancelled = false;
    enrichMovieWithTmdbMedia(baseMovie).then((enriched) => {
      if (!cancelled) setMovie(enriched);
    });
    return () => {
      cancelled = true;
    };
  }, [baseMovie]);

  // Prépare le canvas source (affiche TMDB si dispo, sinon affiche procédurale 35mm)
  useEffect(() => {
    const offscreen = document.createElement("canvas");
    offscreen.width = CANVAS_W;
    offscreen.height = CANVAS_H;
    drawProceduralPoster(offscreen, movie);
    sourceCanvasRef.current = offscreen;
    setSourceVersion((v) => v + 1);

    if (!movie.posterUrl) return;

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      const ctx = offscreen.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
      sourceCanvasRef.current = offscreen;
      setSourceVersion((v) => v + 1);
    };
    img.src = movie.posterUrl;
    return () => {
      cancelled = true;
    };
  }, [movie]);

  const targetBlock = finished
    ? 1
    : PIXEL_STEPS[Math.min(guesses.length, PIXEL_STEPS.length - 1)];

  // Transition fluide de dépixelisation via requestAnimationFrame
  useEffect(() => {
    const targetCanvas = canvasRef.current;
    const sourceCanvas = sourceCanvasRef.current;
    if (!targetCanvas || !sourceCanvas) return;

    const from = currentBlockRef.current;
    const to = targetBlock;

    if (Math.abs(from - to) < 0.2) {
      renderPixelatedCanvas(sourceCanvas, targetCanvas, to);
      currentBlockRef.current = to;
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const duration = 420;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = from + (to - from) * eased;
      renderPixelatedCanvas(sourceCanvas, targetCanvas, val);
      currentBlockRef.current = val;
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targetBlock, sourceVersion]);

  // Intensité du faisceau projecteur (augmente avec la proximité et la progression)
  const bestProximity = guesses.reduce((max, g) => Math.max(max, g.proximity), 0);
  const projectorIntensity = won
    ? 1
    : Math.min(0.88, 0.22 + guesses.length * 0.1 + bestProximity * 0.28);

  const progressiveHints = useMemo(() => {
    const decade = Math.floor(movie.year / 10) * 10;
    return [
      { step: 1, label: "Décennie", value: `Années ${decade}` },
      { step: 2, label: "Genre", value: movie.genres.slice(0, 2).join(" • ") },
      {
        step: 3,
        label: "Origine & durée",
        value: `${movie.country} • ${movie.runtime} min`,
      },
      {
        step: 4,
        label: "Sortie & note",
        value: `${movie.year} • ${movie.rating.toFixed(1)}/10`,
      },
      { step: 5, label: "Réalisateur", value: movie.director },
      { step: 6, label: "Synopsis", value: movie.clue },
    ];
  }, [movie]);

  const finishRound = (isWin: boolean, totalAttempts: number, finalGuesses: typeof guesses) => {
    setFinished(true);
    setWon(isWin);
    const durationMs = Date.now() - startedAtRef.current;
    const score = computePixelScore(isWin, totalAttempts, durationMs);
    const sharePattern = finalGuesses
      .map((g, idx) =>
        isWin && idx === finalGuesses.length - 1
          ? "🟩"
          : g.skipped
            ? "⬜"
            : "🟥"
      )
      .join("");

    const res: GameResult = {
      gameId: PIXEL_POSTER_CONFIG.id,
      mode,
      seed,
      normalizedScore: score,
      won: isWin,
      durationMs,
      primaryMetric: isWin ? `${totalAttempts}/${MAX_ATTEMPTS} essais` : "Échec",
      tieBreaker: isWin ? totalAttempts : MAX_ATTEMPTS + 1,
      sharePattern,
      answerRevealed: `${movie.title} (${movie.year})`,
      rounds: [
        {
          label: "PixelPoster",
          score,
          won: isWin,
          metric: isWin ? `${totalAttempts}/${MAX_ATTEMPTS}` : "X/6",
        },
      ],
      completedAt: new Date().toISOString(),
    };

    if (isWin) {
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

  const handleSelectMovie = (picked: CinemaMovie) => {
    if (finished) return;
    const isMatch = picked.id === movie.id;

    // Calcul de proximité pour intensifier le projecteur
    let proximity = 0;
    if (isMatch) proximity = 1;
    else {
      if (picked.director === movie.director) proximity += 0.5;
      if (Math.abs(picked.year - movie.year) <= 5) proximity += 0.25;
      if (picked.genres.some((g) => movie.genres.includes(g))) proximity += 0.25;
    }

    const nextGuesses = [...guesses, { title: picked.title, proximity }];
    setGuesses(nextGuesses);
    setGuessedIds((prev) => new Set(prev).add(picked.id));

    if (isMatch) {
      finishRound(true, nextGuesses.length, nextGuesses);
    } else if (nextGuesses.length >= MAX_ATTEMPTS) {
      finishRound(false, nextGuesses.length, nextGuesses);
    } else {
      sfx.playPop();
    }
  };

  const handleSkip = () => {
    if (finished) return;
    const nextGuesses = [...guesses, { title: "Passé", skipped: true, proximity: 0 }];
    setGuesses(nextGuesses);
    if (nextGuesses.length >= MAX_ATTEMPTS) {
      finishRound(false, nextGuesses.length, nextGuesses);
    } else {
      sfx.playFlip();
    }
  };

  const unlockedHintCount = finished ? progressiveHints.length : guesses.length + 1;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#E0B04B]/60 to-transparent" />
      <VictoryClap visible={showClap} title={movie.title} />

      {/* En-tête tickets */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <TicketBadge tone="gold">
            PALIER {Math.min(guesses.length + 1, MAX_ATTEMPTS)}/{MAX_ATTEMPTS} •{" "}
            {targetBlock === 1 ? "NET" : `BLOCS ${targetBlock}PX`}
          </TicketBadge>
          {playerName ? (
            <TicketBadge tone="velvet">
              TOUR DE {playerName.toUpperCase()}
            </TicketBadge>
          ) : null}
        </div>

        <TicketBadge tone="neutral">
          <Eye size={13} />
          <span>{movie.posterUrl ? "Affiche TMDB" : "Affiche 35mm"}</span>
        </TicketBadge>
      </div>

      {/* Zone centrale : Affiche + Projecteur à gauche, Indices & Recherche à droite */}
      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-[310px_1fr]">
        {/* Poster + Faisceau projecteur animé */}
        <div className="relative mx-auto flex w-full max-w-[300px] flex-col items-center">
          {/* Faisceau lumineux du projecteur */}
          <motion.div
            aria-hidden="true"
            animate={{
              opacity: projectorIntensity,
              scaleX: 0.85 + projectorIntensity * 0.25,
            }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="pointer-events-none absolute -top-6 left-1/2 -z-0 h-56 w-72 -translate-x-1/2"
            style={{
              background:
                "conic-gradient(from 180deg at 50% 0%, transparent 142deg, rgba(224,176,75,0.28) 172deg, rgba(224,176,75,0.42) 180deg, rgba(224,176,75,0.28) 188deg, transparent 218deg)",
            }}
          />

          <div className="relative z-10 overflow-hidden rounded-2xl border-2 border-[#E0B04B]/60 bg-[#0B0C10] p-2 shadow-[0_8px_0_0_#090A0E]">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="block h-auto w-full rounded-xl"
              aria-label="Affiche de film pixelisée"
            />
          </div>

          {/* Barre de progression des 6 paliers */}
          <div className="mt-3 grid w-full grid-cols-6 gap-1.5">
            {PIXEL_STEPS.map((px, idx) => {
              const reached = idx <= guesses.length || finished;
              return (
                <div
                  key={px}
                  className={`rounded-md border py-1 text-center font-mono text-[10px] font-bold ${
                    reached
                      ? "border-[#E0B04B] bg-[#E0B04B]/15 text-[#F2CB6B]"
                      : "border-[#2D3140] bg-[#181A22] text-[#6B7285]"
                  }`}
                >
                  {px === 1 ? "NET" : `${px}px`}
                </div>
              );
            })}
          </div>
        </div>

        {/* Colonne droite : Autocomplétion + Indices progressifs + Historique */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex-1">
              <MovieAutocomplete
                onSelect={handleSelectMovie}
                excludeIds={guessedIds}
                disabled={finished}
                placeholder="Quel est ce film ?"
              />
            </div>
            <button
              type="button"
              disabled={finished}
              onClick={handleSkip}
              className="inline-flex h-[46px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#353948] bg-[#191B22] px-4 font-display text-xs font-semibold text-[#D6D9E4] shadow-[0_3px_0_0_#0A0B0E] transition-transform hover:border-[#E0B04B] active:translate-y-[2px] disabled:opacity-45"
            >
              <SkipForward size={15} />
              <span>Dépixeliser</span>
            </button>
          </div>

          {/* Indices progressifs */}
          <div className="rounded-2xl border-2 border-[#2D3140] bg-[#191B22] p-4">
            <p className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E0B04B]">
              Indices débloqués ({Math.min(unlockedHintCount, 6)}/6)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {progressiveHints.map((hint, idx) => {
                const unlocked = idx < unlockedHintCount;
                return (
                  <div
                    key={hint.step}
                    className={`rounded-xl border px-3 py-2 text-xs ${
                      unlocked
                        ? "border-[#3A3F52] bg-[#212430] text-[#F4F2EC]"
                        : "border-dashed border-[#2A2E3B] bg-[#14161D] text-[#5F6678]"
                    } ${idx === 5 ? "sm:col-span-2" : ""}`}
                  >
                    <span className="block font-mono text-[10px] uppercase text-[#9CA3B5]">
                      {hint.label}
                    </span>
                    <span className="mt-0.5 block font-medium">
                      {unlocked ? hint.value : "Verrouillé"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Historique des essais */}
          {guesses.length > 0 ? (
            <div className="space-y-1.5">
              {guesses.map((g, i) => (
                <div
                  key={`${g.title}-${i}`}
                  className="flex items-center justify-between rounded-xl border border-[#2F3342] bg-[#171920] px-3 py-2 text-xs"
                >
                  <span className="flex items-center gap-2 font-medium text-[#D0D4E0]">
                    <XCircle
                      size={14}
                      className={
                        g.skipped ? "text-[#7B8194]" : "text-[#D63B4F]"
                      }
                    />
                    {g.title}
                  </span>
                  <span className="font-mono text-[11px] text-[#8F96A8]">
                    Essai {i + 1}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {pendingResult ? (
        <GameContinueBar
          tone="dark"
          label={continueLabel ?? "Voir le score final"}
          summary={
            pendingResult.won
              ? `Bravo ! ${movie.title} (${movie.year})`
              : `L'affiche était : ${movie.title} (${movie.year})`
          }
          subtext={`Réalisé par ${movie.director} • ${movie.genres.join(", ")}`}
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}
    </div>
  );
}
