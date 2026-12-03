"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Film, Lock, SkipForward, XCircle } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import type { CinemaMovie } from "@/games/cinema-shared/types";
import {
  enrichMovieWithTmdbMedia,
  pickMovieForSeed,
} from "@/games/cinema-shared/tmdb";
import { drawProceduralScene } from "@/games/cinema-shared/proceduralArt";
import { MovieAutocomplete } from "@/games/cinema-shared/MovieAutocomplete";
import { TicketBadge } from "@/games/cinema-shared/TicketBadge";
import { VictoryClap } from "@/games/cinema-shared/VictoryClap";
import { CINE_FRAME_CONFIG } from "./config";

const TOTAL_FRAMES = 6;

function computeFrameScore(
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

/** Sous-composant qui rend soit le backdrop TMDB, soit la scène storyboard procédurale 16:9 */
function SceneViewport({
  movie,
  sceneIndex,
}: {
  movie: CinemaMovie;
  sceneIndex: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const backdropUrl = movie.backdropUrls?.[sceneIndex];

  useEffect(() => {
    setImgFailed(false);
  }, [backdropUrl, sceneIndex]);

  useEffect(() => {
    if (backdropUrl && !imgFailed) return;
    if (!canvasRef.current) return;
    drawProceduralScene(canvasRef.current, movie, sceneIndex);
  }, [movie, sceneIndex, backdropUrl, imgFailed]);

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-[#090A0D]">
      {backdropUrl && !imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={backdropUrl}
          alt={`Scène ${sceneIndex + 1} du film mystère`}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <canvas
          ref={canvasRef}
          width={640}
          height={360}
          className="h-full w-full object-cover"
          aria-label={`Plan ${sceneIndex + 1} du film mystère`}
        />
      )}

      {/* Numéro de plan + légende d'ambiance en mode fallback */}
      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
        <span className="rounded-md border border-[#E0B04B]/60 bg-[#0B0C10]/90 px-2.5 py-1 font-mono text-[11px] font-bold text-[#F2CB6B]">
          PLAN 0{sceneIndex + 1}
        </span>

        {(!backdropUrl || imgFailed) && movie.sceneHints[sceneIndex] ? (
          <span className="rounded-md border border-[#353948] bg-[#0B0C10]/90 px-3 py-1 text-xs font-medium text-[#E6E8F0]">
            {movie.sceneHints[sceneIndex]}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Bordure perforée de pellicule 35mm */
function SprocketStrip() {
  return (
    <div
      aria-hidden="true"
      className="flex h-5 w-full items-center justify-between bg-[#0A0B0F] px-2.5"
    >
      {Array.from({ length: 16 }).map((_, i) => (
        <span
          key={i}
          className="h-2.5 w-3.5 rounded-[2px] border border-[#2C303D] bg-[#171922]"
        />
      ))}
    </div>
  );
}

export function CineFrameGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const baseMovie = useMemo(
    () => pickMovieForSeed(seed, "cine-frame"),
    [seed]
  );

  const [movie, setMovie] = useState<CinemaMovie>(baseMovie);
  const [unlockedCount, setUnlockedCount] = useState(1);
  const [activeFrame, setActiveFrame] = useState(0);
  const [slideDir, setSlideDir] = useState(1);
  const [guesses, setGuesses] = useState<Array<{ title: string; skipped?: boolean }>>([]);
  const [guessedIds, setGuessedIds] = useState<Set<string>>(new Set());
  const [finished, setFinished] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);
  const [showClap, setShowClap] = useState(false);

  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    setMovie(baseMovie);
    setUnlockedCount(1);
    setActiveFrame(0);
    setSlideDir(1);
    setGuesses([]);
    setGuessedIds(new Set());
    setFinished(false);
    setPendingResult(null);
    setShowClap(false);
    startedAtRef.current = Date.now();

    let cancelled = false;
    enrichMovieWithTmdbMedia(baseMovie).then((enriched) => {
      if (!cancelled) setMovie(enriched);
    });
    return () => {
      cancelled = true;
    };
  }, [baseMovie]);

  const goToFrame = (idx: number) => {
    if (idx < 0 || idx >= unlockedCount || idx === activeFrame) return;
    setSlideDir(idx > activeFrame ? 1 : -1);
    setActiveFrame(idx);
  };

  const finishRound = (isWin: boolean, totalAttempts: number, finalGuesses: typeof guesses) => {
    setFinished(true);
    setUnlockedCount(TOTAL_FRAMES);
    const durationMs = Date.now() - startedAtRef.current;
    const score = computeFrameScore(isWin, totalAttempts, durationMs);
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
      gameId: CINE_FRAME_CONFIG.id,
      mode,
      seed,
      normalizedScore: score,
      won: isWin,
      durationMs,
      primaryMetric: isWin ? `${totalAttempts}/${TOTAL_FRAMES} plans` : "Échec",
      tieBreaker: isWin ? totalAttempts : TOTAL_FRAMES + 1,
      sharePattern,
      answerRevealed: `${movie.title} (${movie.year})`,
      rounds: [
        {
          label: "CinéFrame",
          score,
          won: isWin,
          metric: isWin ? `${totalAttempts}/${TOTAL_FRAMES}` : "X/6",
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

  const advanceOrFail = (nextGuesses: typeof guesses) => {
    if (nextGuesses.length >= TOTAL_FRAMES) {
      finishRound(false, nextGuesses.length, nextGuesses);
      return;
    }
    sfx.playFlip();
    const nextUnlocked = Math.min(TOTAL_FRAMES, nextGuesses.length + 1);
    setUnlockedCount(nextUnlocked);
    setSlideDir(1);
    setActiveFrame(nextUnlocked - 1);
  };

  const handleSelectMovie = (picked: CinemaMovie) => {
    if (finished) return;
    const nextGuesses = [...guesses, { title: picked.title }];
    setGuesses(nextGuesses);
    setGuessedIds((prev) => new Set(prev).add(picked.id));

    if (picked.id === movie.id) {
      finishRound(true, nextGuesses.length, nextGuesses);
    } else {
      advanceOrFail(nextGuesses);
    }
  };

  const handleSkipFrame = () => {
    if (finished) return;
    const nextGuesses = [...guesses, { title: "Plan passé", skipped: true }];
    setGuesses(nextGuesses);
    advanceOrFail(nextGuesses);
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#E0B04B]/60 to-transparent" />
      <VictoryClap visible={showClap} title={movie.title} />

      {/* En-tête tickets */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <TicketBadge tone="gold">
            SCÈNE {activeFrame + 1} / {TOTAL_FRAMES}
          </TicketBadge>
          {playerName ? (
            <TicketBadge tone="velvet">
              TOUR DE {playerName.toUpperCase()}
            </TicketBadge>
          ) : null}
        </div>

        <TicketBadge tone="neutral">
          <Film size={13} />
          <span>
            {movie.backdropUrls && movie.backdropUrls.length > 0
              ? "Stills TMDB"
              : "Storyboard 35mm"}
          </span>
        </TicketBadge>
      </div>

      {/* Pellicule 35mm avec bordures perforées et défilement horizontal */}
      <div className="overflow-hidden rounded-2xl border-2 border-[#353948] bg-[#0A0B0F] shadow-[0_8px_0_0_#07080B]">
        <SprocketStrip />

        <div className="relative overflow-hidden border-y border-[#272B38]">
          <AnimatePresence mode="popLayout" initial={false} custom={slideDir}>
            <motion.div
              key={`${movie.id}-frame-${activeFrame}`}
              custom={slideDir}
              initial={{ x: slideDir > 0 ? "100%" : "-100%", opacity: 0.4 }}
              animate={{ x: "0%", opacity: 1 }}
              exit={{ x: slideDir > 0 ? "-100%" : "100%", opacity: 0.4 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
              <SceneViewport movie={movie} sceneIndex={activeFrame} />
            </motion.div>
          </AnimatePresence>
        </div>

        <SprocketStrip />
      </div>

      {/* Boutons 1 à 6 pour naviguer entre les scènes débloquées */}
      <div className="grid grid-cols-6 gap-2">
        {Array.from({ length: TOTAL_FRAMES }).map((_, idx) => {
          const unlocked = idx < unlockedCount;
          const isCurrent = idx === activeFrame;
          return (
            <button
              key={idx}
              type="button"
              disabled={!unlocked}
              onClick={() => goToFrame(idx)}
              className={`flex h-10 items-center justify-center gap-1 rounded-xl border-2 font-mono text-sm font-bold transition-all ${
                isCurrent
                  ? "cursor-pointer border-[#E0B04B] bg-[#E0B04B] text-[#121318] shadow-[0_3px_0_0_#8A6518]"
                  : unlocked
                    ? "cursor-pointer border-[#3A3F52] bg-[#191B22] text-[#F4F2EC] hover:border-[#E0B04B]"
                    : "cursor-not-allowed border-[#252834] bg-[#14161D] text-[#5B6174]"
              }`}
            >
              {unlocked ? idx + 1 : <Lock size={13} />}
            </button>
          );
        })}
      </div>

      {/* Barre de recherche + bouton Passer */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <MovieAutocomplete
            onSelect={handleSelectMovie}
            excludeIds={guessedIds}
            disabled={finished}
            placeholder="De quel film provient cette scène ?"
          />
        </div>
        <button
          type="button"
          disabled={finished}
          onClick={handleSkipFrame}
          className="inline-flex h-[46px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#353948] bg-[#191B22] px-4 font-display text-xs font-semibold text-[#D6D9E4] shadow-[0_3px_0_0_#0A0B0E] transition-transform hover:border-[#E0B04B] active:translate-y-[2px] disabled:opacity-45"
        >
          <SkipForward size={15} />
          <span>
            {unlockedCount < TOTAL_FRAMES ? "Scène suivante" : "Abandonner"}
          </span>
        </button>
      </div>

      {/* Historique des essais */}
      {guesses.length > 0 ? (
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {guesses.map((g, i) => (
            <div
              key={`${g.title}-${i}`}
              className="flex items-center justify-between rounded-xl border border-[#2F3342] bg-[#171920] px-3 py-2 text-xs"
            >
              <span className="flex items-center gap-2 truncate font-medium text-[#D0D4E0]">
                <XCircle
                  size={14}
                  className={
                    g.skipped ? "text-[#7B8194]" : "text-[#D63B4F]"
                  }
                />
                <span className="truncate">{g.title}</span>
              </span>
              <span className="ml-2 shrink-0 font-mono text-[11px] text-[#8F96A8]">
                Plan 0{i + 1}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {pendingResult ? (
        <GameContinueBar
          tone="dark"
          label={continueLabel ?? "Voir le score final"}
          summary={
            pendingResult.won
              ? `Bravo ! ${movie.title} (${movie.year})`
              : `Le film était : ${movie.title} (${movie.year})`
          }
          subtext={`Réalisé par ${movie.director} • Parcourez les 6 plans ci-dessus`}
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}
    </div>
  );
}
