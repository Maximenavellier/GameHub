"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Disc3,
  Pause,
  Play,
  Search,
  SkipForward,
  Volume2,
  XCircle,
} from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { seededPick } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import tracksData from "./tracks.json";
import { BLIND_TEST_CONFIG } from "./config";

interface TrackEntry {
  id: string;
  artist: string;
  title: string;
}

const ALL_TRACKS = tracksData as TrackEntry[];
const CLIP_DURATIONS = [1, 2, 4, 7, 11, 16] as const;
const MAX_ATTEMPTS = CLIP_DURATIONS.length;

function normStr(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function BlindTestGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const targetTrack = useMemo(
    () => seededPick(ALL_TRACKS, `blind-test:${seed}`),
    [seed]
  );

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [artworkUrl, setArtworkUrl] = useState<string | null>(null);
  const [loadingAudio, setLoadingAudio] = useState(true);
  const [audioError, setAudioError] = useState(false);

  const [attemptIdx, setAttemptIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playTime, setPlayTime] = useState(0);
  const [query, setQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [guesses, setGuesses] = useState<
    Array<{ label: string; skipped?: boolean; artistMatch?: boolean }>
  >([]);
  const [guessedIds, setGuessedIds] = useState<Set<string>>(new Set());
  const [finished, setFinished] = useState(false);
  const [won, setWon] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number>(0);
  const startedAtRef = useRef<number>(Date.now());

  const maxAllowedSec = finished
    ? 25
    : CLIP_DURATIONS[Math.min(attemptIdx, MAX_ATTEMPTS - 1)];

  const stopAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    cancelAnimationFrame(rafRef.current);
    setIsPlaying(false);
    setPlayTime(0);
  }, []);

  // Récupère l'extrait MP3 30s + pochette sur l'API gratuite iTunes Search
  useEffect(() => {
    let cancelled = false;
    stopAudio();
    setLoadingAudio(true);
    setAudioError(false);
    setPreviewUrl(null);
    setArtworkUrl(null);
    setAttemptIdx(0);
    setQuery("");
    setGuesses([]);
    setGuessedIds(new Set());
    setFinished(false);
    setWon(false);
    setPendingResult(null);
    startedAtRef.current = Date.now();

    const term = `${targetTrack.artist} ${targetTrack.title}`;
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=3&country=FR`;

    fetch(url)
      .then((res) => res.json())
      .then(
        (data: {
          results?: Array<{ previewUrl?: string; artworkUrl100?: string }>;
        }) => {
          if (cancelled) return;
          const match = data.results?.find((r) => r.previewUrl);
          if (match?.previewUrl) {
            setPreviewUrl(match.previewUrl);
            if (match.artworkUrl100) {
              setArtworkUrl(
                match.artworkUrl100.replace("100x100bb", "300x300bb")
              );
            }
          } else {
            setAudioError(true);
          }
          setLoadingAudio(false);
        }
      )
      .catch(() => {
        if (cancelled) return;
        setAudioError(true);
        setLoadingAudio(false);
      });

    return () => {
      cancelled = true;
      stopAudio();
    };
  }, [targetTrack, stopAudio]);

  const togglePlay = () => {
    if (!previewUrl) return;
    if (isPlaying) {
      stopAudio();
      return;
    }

    if (!audioRef.current || audioRef.current.src !== previewUrl) {
      audioRef.current = new Audio(previewUrl);
    }
    const audio = audioRef.current;
    audio.currentTime = 0;
    audio
      .play()
      .then(() => {
        setIsPlaying(true);
        const tick = () => {
          if (!audioRef.current) return;
          const t = audioRef.current.currentTime;
          setPlayTime(t);
          if (t >= maxAllowedSec || audioRef.current.ended) {
            stopAudio();
          } else {
            rafRef.current = requestAnimationFrame(tick);
          }
        };
        rafRef.current = requestAnimationFrame(tick);
      })
      .catch(() => {
        setAudioError(true);
      });
  };

  const suggestions = useMemo(() => {
    const q = normStr(query);
    if (!q) return [];
    return ALL_TRACKS.filter((t) => {
      if (guessedIds.has(t.id)) return false;
      return (
        normStr(t.title).includes(q) ||
        normStr(t.artist).includes(q) ||
        normStr(`${t.artist} ${t.title}`).includes(q)
      );
    }).slice(0, 7);
  }, [query, guessedIds]);

  const finalize = (
    isWin: boolean,
    attemptsUsed: number,
    finalGuesses: typeof guesses
  ) => {
    stopAudio();
    setFinished(true);
    setWon(isWin);

    const scoreByTry = [1000, 880, 760, 640, 520, 400];
    const score = isWin ? (scoreByTry[attemptsUsed - 1] ?? 400) : 0;
    const durationMs = Date.now() - startedAtRef.current;

    if (isWin) {
      sfx.playSuccess();
    } else {
      sfx.playError();
    }

    setPendingResult({
      gameId: BLIND_TEST_CONFIG.id,
      mode,
      seed,
      normalizedScore: score,
      won: isWin,
      durationMs,
      primaryMetric: isWin
        ? `${CLIP_DURATIONS[attemptsUsed - 1]}s (${attemptsUsed}/${MAX_ATTEMPTS})`
        : "Non trouvé",
      tieBreaker: isWin ? attemptsUsed : MAX_ATTEMPTS + 1,
      sharePattern: finalGuesses
        .map((g, i) =>
          isWin && i === finalGuesses.length - 1
            ? "🟩"
            : g.artistMatch
              ? "🟨"
              : g.skipped
                ? "⬜"
                : "🟥"
        )
        .join(""),
      answerRevealed: `${targetTrack.artist} — ${targetTrack.title}`,
      rounds: [
        {
          label: "Blind Test",
          score,
          won: isWin,
          metric: isWin ? `${attemptsUsed}/6` : "X/6",
        },
      ],
      completedAt: new Date().toISOString(),
    });
  };

  const handleSelectTrack = (track: TrackEntry) => {
    if (finished) return;
    setQuery("");
    setDropdownOpen(false);

    const isExact = track.id === targetTrack.id;
    const artistMatch =
      !isExact && normStr(track.artist) === normStr(targetTrack.artist);
    const nextGuesses = [
      ...guesses,
      { label: `${track.artist} — ${track.title}`, artistMatch },
    ];
    setGuesses(nextGuesses);
    setGuessedIds((prev) => new Set(prev).add(track.id));

    if (isExact) {
      finalize(true, nextGuesses.length, nextGuesses);
    } else if (nextGuesses.length >= MAX_ATTEMPTS) {
      finalize(false, nextGuesses.length, nextGuesses);
    } else {
      sfx.playError();
      setAttemptIdx((i) => Math.min(MAX_ATTEMPTS - 1, i + 1));
    }
  };

  const handleSkip = () => {
    if (finished) return;
    const nextGuesses = [...guesses, { label: "Extrait passé", skipped: true }];
    setGuesses(nextGuesses);
    if (nextGuesses.length >= MAX_ATTEMPTS) {
      finalize(false, nextGuesses.length, nextGuesses);
    } else {
      sfx.playPop();
      setAttemptIdx((i) => Math.min(MAX_ATTEMPTS - 1, i + 1));
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 text-[#F4EFE6]">
      {/* En-tête platine */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5A93C]/60 bg-[#E5A93C]/12 px-3 py-1 font-mono text-xs font-bold text-[#F3C669]">
          <Volume2 size={14} />
          EXTRAIT {maxAllowedSec}s ({Math.min(attemptIdx + 1, MAX_ATTEMPTS)}/
          {MAX_ATTEMPTS})
        </span>
        {playerName ? (
          <span className="rounded-lg border border-[#443E37] bg-[#2D2924] px-2.5 py-1 text-xs font-semibold text-[#E5A93C]">
            Tour de {playerName}
          </span>
        ) : null}
      </div>

      {/* Platine vinyle centrale */}
      <div className="flex flex-col items-center rounded-2xl border-2 border-[#3C362F] bg-[#211E1B] p-6 shadow-[0_8px_0_0_#0D0B0A]">
        <div className="relative flex items-center justify-center">
          {/* Disque vinyle tournant */}
          <motion.div
            animate={isPlaying ? { rotate: 360 } : { rotate: 0 }}
            transition={
              isPlaying
                ? { repeat: Infinity, duration: 3.2, ease: "linear" }
                : { duration: 0.4 }
            }
            className="relative flex h-44 w-44 items-center justify-center rounded-full border-4 border-[#11100E] bg-[#141312] shadow-inner sm:h-52 sm:w-52"
            style={{
              backgroundImage:
                "repeating-radial-gradient(circle, #181715 0px, #181715 4px, #24211E 5px, #181715 6px)",
            }}
          >
            {/* Étiquette centrale / Pochette album à la victoire */}
            <div className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-[#E5A93C] bg-[#B82538] sm:h-24 sm:w-24">
              {finished && artworkUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={artworkUrl}
                  alt={targetTrack.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Disc3 size={28} className="text-[#F4EFE6]/80" />
              )}
              <span className="absolute h-3 w-3 rounded-full border border-[#161412] bg-[#161412]" />
            </div>
          </motion.div>

          {/* Bras de lecture (tonearm) qui pivote sur le vinyle */}
          <motion.svg
            viewBox="0 0 90 150"
            aria-hidden="true"
            animate={{ rotate: isPlaying ? 8 : -20 }}
            transition={{ type: "spring", stiffness: 110, damping: 16 }}
            style={{ transformOrigin: "64px 24px" }}
            className="pointer-events-none absolute -right-7 -top-2 z-20 h-36 w-24 sm:-right-9 sm:h-40"
          >
            <circle cx="64" cy="24" r="14" fill="#3B352D" stroke="#9E9589" strokeWidth="2.5" />
            <circle cx="64" cy="24" r="6" fill="#E5A93C" />
            <path
              d="M64 24 L48 92 L26 118"
              fill="none"
              stroke="#D6CEC2"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x="16"
              y="114"
              width="16"
              height="10"
              rx="2"
              transform="rotate(-38 24 119)"
              fill="#E5A93C"
              stroke="#161412"
              strokeWidth="1.5"
            />
          </motion.svg>
        </div>

        {/* Égaliseur studio animé */}
        <div className="mt-5 flex h-8 items-end justify-center gap-1.5">
          {[0.4, 0.9, 0.6, 1, 0.75, 0.5, 0.85, 0.45, 0.95, 0.65].map(
            (amp, i) => (
              <motion.span
                key={i}
                animate={
                  isPlaying
                    ? { height: ["6px", `${Math.round(amp * 28)}px`, "8px"] }
                    : { height: "6px" }
                }
                transition={
                  isPlaying
                    ? {
                        repeat: Infinity,
                        duration: 0.45 + (i % 3) * 0.14,
                        ease: "easeInOut",
                      }
                    : { duration: 0.2 }
                }
                className="w-1.5 rounded-full bg-[#E5A93C]"
              />
            )
          )}
        </div>

        {/* Barre de lecture studio 16s avec 6 paliers */}
        <div className="mt-4 w-full">
          <div className="relative h-3 w-full overflow-hidden rounded-full border border-[#443E37] bg-[#141210]">
            {/* Zone débloquée */}
            <div
              className="absolute inset-y-0 left-0 bg-[#3B352D]"
              style={{ width: `${Math.min(100, (maxAllowedSec / 16) * 100)}%` }}
            />
            {/* Progression lecture en cours */}
            <div
              className="absolute inset-y-0 left-0 bg-[#E5A93C]"
              style={{ width: `${Math.min(100, (playTime / 16) * 100)}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[#9E9589]">
            {CLIP_DURATIONS.map((sec) => (
              <span
                key={sec}
                className={sec <= maxAllowedSec ? "font-bold text-[#E5A93C]" : ""}
              >
                {sec}s
              </span>
            ))}
          </div>
        </div>

        {/* Bouton Play / Pause */}
        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            disabled={loadingAudio || audioError}
            onClick={togglePlay}
            className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border-2 border-[#161412] bg-[#E5A93C] px-6 font-display text-sm font-bold text-[#161412] shadow-[0_3px_0_0_#9A6B12] active:translate-y-[2px] disabled:opacity-45"
          >
            {isPlaying ? <Pause size={17} /> : <Play size={17} />}
            <span>
              {loadingAudio
                ? "Chargement audio..."
                : audioError
                  ? "Extrait indisponible"
                  : isPlaying
                    ? "Pause"
                    : `Écouter (${maxAllowedSec}s)`}
            </span>
          </button>

          {!finished ? (
            <button
              type="button"
              onClick={handleSkip}
              className="inline-flex h-12 cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#443E37] bg-[#2D2924] px-4 font-display text-xs font-semibold text-[#E6DFD3] hover:border-[#E5A93C]"
            >
              <SkipForward size={15} />
              <span>
                {attemptIdx + 1 < MAX_ATTEMPTS
                  ? `+${CLIP_DURATIONS[attemptIdx + 1] - CLIP_DURATIONS[attemptIdx]}s`
                  : "Abandonner"}
              </span>
            </button>
          ) : null}
        </div>
      </div>

      {pendingResult ? (
        <GameContinueBar
          label={continueLabel ?? "Voir le score final"}
          summary={`${targetTrack.artist} — ${targetTrack.title}`}
          subtext={
            pendingResult.won
              ? `Trouvé en ${pendingResult.primaryMetric} (${pendingResult.normalizedScore}/1000). Vous pouvez écouter 25s d'extrait.`
              : `Extrait révélé ci-dessus. Vous pouvez lancer l'écoute de 25s.`
          }
          tone="dark"
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}

      {/* Autocomplétion des 150+ titres */}
      <div className="relative">
        <div className="flex items-center gap-2 rounded-xl border-2 border-[#443E37] bg-[#211E1B] px-3.5 py-2.5 focus-within:border-[#E5A93C]">
          <Search size={16} className="text-[#9E9589]" />
          <input
            type="text"
            value={query}
            disabled={finished}
            onFocus={() => setDropdownOpen(true)}
            onBlur={() => setTimeout(() => setDropdownOpen(false), 150)}
            onChange={(e) => {
              setQuery(e.target.value);
              setDropdownOpen(true);
            }}
            placeholder="Rechercher un artiste ou un titre..."
            className="w-full bg-transparent text-sm font-medium text-[#F4EFE6] placeholder:text-[#847B70] focus:outline-none disabled:opacity-50"
          />
        </div>

        {dropdownOpen && query.trim().length > 0 ? (
          <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-56 overflow-y-auto rounded-xl border-2 border-[#443E37] bg-[#211E1B] p-1.5 shadow-[0_8px_0_0_#0D0B0A]">
            {suggestions.length === 0 ? (
              <p className="px-3 py-2 text-xs text-[#9E9589]">
                Aucun titre correspondant.
              </p>
            ) : (
              suggestions.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectTrack(track);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-[#F4EFE6] hover:bg-[#E5A93C] hover:text-[#161412]"
                >
                  <span className="truncate font-semibold">{track.title}</span>
                  <span className="shrink-0 font-mono text-xs opacity-80">
                    {track.artist}
                  </span>
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>

      {/* Historique des essais */}
      {guesses.length > 0 ? (
        <div className="space-y-1.5">
          {guesses.map((g, idx) => (
            <div
              key={`${g.label}-${idx}`}
              className="flex items-center justify-between rounded-xl border border-[#3C362F] bg-[#1C1A17] px-3 py-2 text-xs"
            >
              <span className="flex items-center gap-2 font-medium">
                <XCircle
                  size={14}
                  className={
                    won && idx === guesses.length - 1
                      ? "text-[#22C55E]"
                      : g.artistMatch
                        ? "text-[#E5A93C]"
                        : "text-[#D94E2A]"
                  }
                />
                {g.label}
              </span>
              {g.artistMatch ? (
                <span className="font-mono text-[10px] font-bold text-[#E5A93C]">
                  BON ARTISTE !
                </span>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
