"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Delete, Flag, Shuffle, Sparkles } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { seededPick } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import { LA_RUCHE_CONFIG } from "./config";
import {
  buildValidWordsForHive,
  HIVE_PUZZLES,
  isPangram,
  scoreWord,
} from "./hives";

const DUEL_DURATION_SEC = 180; // 3 minutes en Duel

const RANKS = [
  { label: "Débutant", ratio: 0 },
  { label: "Malin", ratio: 0.15 },
  { label: "Solide", ratio: 0.35 },
  { label: "Brillant", ratio: 0.6 },
  { label: "Génie", ratio: 0.85 },
] as const;

/** Petite abeille SVG géométrique qui vole le long de la jauge */
function HoneyBeeIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      {/* Ailes */}
      <ellipse cx="9" cy="7" rx="4" ry="2.5" fill="#E0F2FE" stroke="#181A1F" strokeWidth="1.5" />
      <ellipse cx="15" cy="7" rx="4" ry="2.5" fill="#E0F2FE" stroke="#181A1F" strokeWidth="1.5" />
      {/* Corps rayé miel */}
      <ellipse cx="12" cy="14" rx="7" ry="5" fill="#F4B925" stroke="#181A1F" strokeWidth="1.8" />
      <line x1="9" y1="9.5" x2="9" y2="18.5" stroke="#181A1F" strokeWidth="2.2" />
      <line x1="13" y1="9.2" x2="13" y2="18.8" stroke="#181A1F" strokeWidth="2.2" />
      {/* Œil */}
      <circle cx="16.5" cy="13" r="1.1" fill="#181A1F" />
    </svg>
  );
}

/** Position géométrique des 6 hexagones autour du centre */
const OUTER_OFFSETS = [
  { x: 0, y: -64 },
  { x: 56, y: -32 },
  { x: 56, y: 32 },
  { x: 0, y: 64 },
  { x: -56, y: 32 },
  { x: -56, y: -32 },
];

export function LaRucheGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const hive = useMemo(
    () => seededPick(HIVE_PUZZLES, `la-ruche:${seed}`),
    [seed]
  );
  const validWords = useMemo(() => buildValidWordsForHive(hive), [hive]);

  // Seuil "Génie" réaliste pour cette ruche
  const geniusTarget = useMemo(() => {
    let totalPossible = 0;
    for (const w of validWords) {
      totalPossible += scoreWord(w, hive);
    }
    return Math.max(40, Math.min(110, Math.round(totalPossible * 0.45)));
  }, [validWords, hive]);

  const [outerLetters, setOuterLetters] = useState<string[]>([...hive.outer]);
  const [input, setInput] = useState("");
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [points, setPoints] = useState(0);
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "err" | "gold" } | null>(null);
  const [timeLeft, setTimeLeft] = useState(DUEL_DURATION_SEC);
  const [finished, setFinished] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);
  const [missedSample, setMissedSample] = useState<string[]>([]);

  const startedAtRef = useRef<number>(Date.now());
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completedRef = useRef(false);
  const pointsRef = useRef(points);
  const foundWordsRef = useRef(foundWords);

  useEffect(() => {
    pointsRef.current = points;
    foundWordsRef.current = foundWords;
  }, [points, foundWords]);

  useEffect(() => {
    setOuterLetters([...hive.outer]);
    setInput("");
    setFoundWords([]);
    setPoints(0);
    setToast(null);
    setTimeLeft(DUEL_DURATION_SEC);
    setFinished(false);
    setPendingResult(null);
    setMissedSample([]);
    completedRef.current = false;
    startedAtRef.current = Date.now();
  }, [hive, seed]);

  const showToast = useCallback((text: string, tone: "ok" | "err" | "gold") => {
    setToast({ text, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 1600);
  }, []);

  const finalize = useCallback(
    (finalPts: number, finalWords: string[]) => {
      if (completedRef.current) return;
      completedRef.current = true;
      setFinished(true);

      const normalizedScore = Math.min(
        1000,
        Math.round((finalPts / geniusTarget) * 1000)
      );
      const pangramCount = finalWords.filter((w) => isPangram(w, hive)).length;
      const durationMs = Date.now() - startedAtRef.current;

      const missedPangrams = Array.from(validWords)
        .filter((w) => isPangram(w, hive) && !finalWords.includes(w))
        .slice(0, 2);
      const missedLong = Array.from(validWords)
        .filter((w) => !finalWords.includes(w) && !missedPangrams.includes(w))
        .sort((a, b) => b.length - a.length)
        .slice(0, 4);
      setMissedSample([...missedPangrams, ...missedLong].slice(0, 5));

      if (normalizedScore >= 400) {
        sfx.playSuccess();
      } else {
        sfx.playPop();
      }

      setPendingResult({
        gameId: LA_RUCHE_CONFIG.id,
        mode,
        seed,
        normalizedScore,
        won: normalizedScore >= 400,
        durationMs,
        primaryMetric: `${finalWords.length} mots (${finalPts} pts)`,
        sharePattern: `🐝 La Ruche : ${finalWords.length} mots • ${finalPts} pts${pangramCount > 0 ? ` • ${pangramCount} Pangramme` : ""}`,
        answerRevealed: `${finalWords.length} mots trouvés sur ${validWords.size} possibles`,
        rounds: [
          {
            label: "La Ruche",
            score: normalizedScore,
            won: normalizedScore >= 400,
            metric: `${finalPts} pts`,
          },
        ],
        completedAt: new Date().toISOString(),
      });
    },
    [geniusTarget, hive, mode, seed, validWords]
  );

  // Chrono 3 min actif en mode Duel
  useEffect(() => {
    if (mode !== "duel" || finished) return;
    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timer);
          finalize(pointsRef.current, foundWordsRef.current);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [mode, finished, finalize]);

  const submitWord = useCallback(() => {
    if (finished) return;
    const word = input
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z]/g, "");
    setInput("");

    if (word.length < 4) {
      showToast("Trop court (4 lettres min)", "err");
      return;
    }
    if (!word.includes(hive.center)) {
      showToast(`La lettre ${hive.center} est obligatoire`, "err");
      return;
    }
    if (foundWords.includes(word)) {
      showToast("Déjà trouvé !", "err");
      return;
    }
    if (!validWords.has(word)) {
      showToast("Mot absent du lexique", "err");
      return;
    }

    const earned = scoreWord(word, hive);
    const pangram = isPangram(word, hive);
    const nextWords = [word, ...foundWords];
    const nextPts = points + earned;
    setFoundWords(nextWords);
    setPoints(nextPts);

    if (pangram) {
      sfx.playSuccess();
      showToast(`PANGRAMME ! +${earned} pts`, "gold");
    } else {
      sfx.playPop();
      showToast(`+${earned} pt${earned > 1 ? "s" : ""}`, "ok");
    }
  }, [finished, input, hive, foundWords, validWords, points, showToast]);

  // Clavier physique
  useEffect(() => {
    const allowed = new Set([hive.center, ...hive.outer]);
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Enter") {
        e.preventDefault();
        submitWord();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        setInput((p) => p.slice(0, -1));
      } else if (e.key.length === 1) {
        const ch = e.key
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toUpperCase();
        if (allowed.has(ch)) {
          e.preventDefault();
          setInput((p) => (p.length < 14 ? p + ch : p));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hive, finished, submitWord]);

  const progressRatio = Math.min(1, points / geniusTarget);
  const currentRank =
    [...RANKS].reverse().find((r) => progressRatio >= r.ratio) ?? RANKS[0];

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 text-[#181A1F]">
      {/* Jauge de rang avec abeille animée */}
      <div className="rounded-2xl border-2 border-[#181A1F] bg-white p-4 shadow-[0_5px_0_0_#181A1F]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-lg border-2 border-[#181A1F] bg-[#F4B925] px-2.5 py-0.5 font-display text-xs font-bold text-[#181A1F]">
              {currentRank.label}
            </span>
            <span className="font-mono text-sm font-bold text-[#181A1F]">
              {points} pts
            </span>
            {playerName ? (
              <span className="rounded-lg bg-[#F1EAD9] px-2 py-0.5 text-xs font-semibold text-[#595E6B]">
                {playerName}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {mode === "duel" ? (
              <span
                className={`inline-flex items-center gap-1 rounded-lg border-2 px-2.5 py-0.5 font-mono text-xs font-bold ${
                  timeLeft <= 20
                    ? "border-[#DC2626] bg-[#FEE2E2] text-[#DC2626]"
                    : "border-[#181A1F] bg-[#FBF8F0]"
                }`}
              >
                <Clock size={13} />
                {mins}:{String(secs).padStart(2, "0")}
              </span>
            ) : null}

            <button
              type="button"
              onClick={() => finalize(points, foundWords)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D8D3C8] bg-[#FBF8F0] px-2.5 py-1 text-xs font-semibold text-[#595E6B] hover:border-[#181A1F] hover:text-[#181A1F]"
            >
              <Flag size={12} />
              <span>Terminer</span>
            </button>
          </div>
        </div>

        {/* Barre de progression miel + abeille volante */}
        <div className="relative mt-4 h-3 rounded-full border border-[#D8D3C8] bg-[#F1EAD9]">
          <motion.div
            animate={{ width: `${Math.max(4, progressRatio * 100)}%` }}
            transition={{ type: "spring", stiffness: 160, damping: 20 }}
            className="h-full rounded-full bg-[#F4B925]"
          />
          <motion.div
            animate={{
              left: `${Math.min(96, Math.max(4, progressRatio * 100))}%`,
              y: [0, -3, 0],
            }}
            transition={{
              left: { type: "spring", stiffness: 160, damping: 18 },
              y: { repeat: Infinity, duration: 1.6, ease: "easeInOut" },
            }}
            className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
          >
            <HoneyBeeIcon />
          </motion.div>
        </div>

        <div className="mt-2 flex justify-between font-mono text-[10px] text-[#7A7162]">
          {RANKS.map((r) => (
            <span key={r.label}>{r.label}</span>
          ))}
        </div>
      </div>

      {/* Zone centrale : Ruche hexagonale + Liste des mots trouvés */}
      <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_260px]">
        <div className="flex flex-col items-center">
          {/* Toast */}
          <div className="h-7">
            <AnimatePresence>
              {toast ? (
                <motion.span
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className={`inline-flex items-center gap-1 rounded-lg border-2 px-3 py-0.5 text-xs font-bold ${
                    toast.tone === "gold"
                      ? "border-[#8F6200] bg-[#F4B925] text-[#181A1F]"
                      : toast.tone === "ok"
                        ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]"
                        : "border-[#181A1F] bg-[#181A1F] text-white"
                  }`}
                >
                  {toast.tone === "gold" ? <Sparkles size={12} /> : null}
                  {toast.text}
                </motion.span>
              ) : null}
            </AnimatePresence>
          </div>

          {/* Mot en cours de frappe */}
          <div className="my-2 flex h-11 items-center justify-center font-mono text-2xl font-bold tracking-widest uppercase">
            {input.length === 0 ? (
              <span className="text-base font-normal tracking-normal text-[#9CA3AF]">
                Tapez ou cliquez les hexagones...
              </span>
            ) : (
              input.split("").map((ch, idx) => (
                <span
                  key={idx}
                  className={
                    ch === hive.center ? "text-[#D99B06]" : "text-[#181A1F]"
                  }
                >
                  {ch}
                </span>
              ))
            )}
          </div>

          {/* Cluster d'hexagones */}
          <div className="relative my-3 h-[210px] w-[210px] select-none">
            {/* Hexagone central (obligatoire, doré) */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.86 }}
              whileHover={{ scale: 1.05 }}
              transition={{ type: "spring", stiffness: 450, damping: 18 }}
              onClick={() =>
                !finished &&
                setInput((p) => (p.length < 14 ? p + hive.center : p))
              }
              style={{
                left: "50%",
                top: "50%",
                clipPath:
                  "polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0% 50%)",
              }}
              className="absolute -ml-[35px] -mt-[32px] flex h-[64px] w-[70px] cursor-pointer items-center justify-center bg-[#F4B925] font-display text-2xl font-bold text-[#181A1F] shadow-sm"
            >
              {hive.center}
            </motion.button>

            {/* 6 hexagones extérieurs */}
            {outerLetters.map((letter, idx) => {
              const off = OUTER_OFFSETS[idx];
              return (
                <motion.button
                  key={`${letter}-${idx}`}
                  type="button"
                  whileTap={{ scale: 0.86 }}
                  whileHover={{ scale: 1.05 }}
                  transition={{ type: "spring", stiffness: 450, damping: 18 }}
                  onClick={() =>
                    !finished &&
                    setInput((p) => (p.length < 14 ? p + letter : p))
                  }
                  style={{
                    left: `calc(50% + ${off.x}px)`,
                    top: `calc(50% + ${off.y}px)`,
                    clipPath:
                      "polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0% 50%)",
                  }}
                  className="absolute -ml-[35px] -mt-[32px] flex h-[64px] w-[70px] cursor-pointer items-center justify-center bg-[#EAE2CE] font-display text-2xl font-bold text-[#181A1F] hover:bg-[#E1D7BE]"
                >
                  {letter}
                </motion.button>
              );
            })}
          </div>

          {/* Boutons Effacer / Mélanger / Valider */}
          <div className="mt-2 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setInput((p) => p.slice(0, -1))}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#181A1F] bg-white px-3.5 font-display text-xs font-bold shadow-[0_3px_0_0_#181A1F] active:translate-y-[2px]"
            >
              <Delete size={15} />
              <span>Effacer</span>
            </button>

            <button
              type="button"
              aria-label="Mélanger les lettres"
              onClick={() =>
                setOuterLetters((prev) => [...prev].sort(() => Math.random() - 0.5))
              }
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-[#181A1F] bg-white shadow-[0_3px_0_0_#181A1F] active:translate-y-[2px]"
            >
              <Shuffle size={15} />
            </button>

            <button
              type="button"
              onClick={submitWord}
              className="inline-flex h-10 cursor-pointer items-center rounded-xl border-2 border-[#181A1F] bg-[#F4B925] px-5 font-display text-sm font-bold text-[#181A1F] shadow-[0_3px_0_0_#8F6200] active:translate-y-[2px]"
            >
              Valider
            </button>
          </div>
        </div>

        {/* Colonne droite : Mots trouvés */}
        <div className="h-[310px] overflow-y-auto rounded-2xl border-2 border-[#D8D3C8] bg-white p-4">
          <p className="mb-2.5 font-mono text-xs font-bold text-[#595E6B]">
            Mots trouvés ({foundWords.length})
          </p>
          {foundWords.length === 0 ? (
            <p className="text-xs text-[#9CA3AF]">
              4 lettres minimum, contenant toujours la lettre{" "}
              <strong className="text-[#D99B06]">{hive.center}</strong>.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {foundWords.map((w) => {
                const pan = isPangram(w, hive);
                return (
                  <span
                    key={w}
                    className={`rounded-lg border px-2 py-0.5 font-mono text-xs font-bold ${
                      pan
                        ? "border-[#8F6200] bg-[#FEF3C7] text-[#8F6200]"
                        : "border-[#E5DFD0] bg-[#FBF8F0] text-[#181A1F]"
                    }`}
                  >
                    {w}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {pendingResult ? (
        <GameContinueBar
          label={continueLabel ?? "Voir le score final"}
          summary={`${pendingResult.primaryMetric} (${pendingResult.normalizedScore}/1000) sur ${validWords.size} mots possibles`}
          subtext={
            missedSample.length > 0
              ? `Exemples de mots manqués : ${missedSample.join(" • ")}`
              : undefined
          }
          tone="light"
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}
    </div>
  );
}
