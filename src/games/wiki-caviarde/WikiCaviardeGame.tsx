"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Flag, Send, Sparkles } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { seededPick } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import articlesData from "./articles.json";
import { WIKI_CAVIARDE_CONFIG } from "./config";

const ALL_ARTICLES = articlesData as string[];

interface Token {
  id: number;
  text: string;
  isWord: boolean;
  norm: string;
  isTitle: boolean;
}

function normalizeToken(word: string): string {
  return word
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function tokenize(text: string, isTitle: boolean, startId: number): Token[] {
  const parts = text.match(/[A-Za-zÀ-ÖØ-öø-ÿ0-9]+|[^A-Za-zÀ-ÖØ-öø-ÿ0-9]+/g) ?? [];
  return parts.map((part, i) => {
    const isWord = /[A-Za-zÀ-ÖØ-öø-ÿ0-9]/.test(part);
    return {
      id: startId + i,
      text: part,
      isWord,
      norm: isWord ? normalizeToken(part) : "",
      isTitle,
    };
  });
}

function isExactWordMatch(guessNorm: string, targetNorm: string): boolean {
  if (!guessNorm || !targetNorm) return false;
  if (guessNorm === targetNorm) return true;
  // Tolérance pluriel simple (s / x) pour mots >= 4 lettres
  if (
    guessNorm.length >= 4 &&
    (guessNorm + "s" === targetNorm ||
      targetNorm + "s" === guessNorm ||
      guessNorm + "x" === targetNorm ||
      targetNorm + "x" === guessNorm)
  ) {
    return true;
  }
  return false;
}

/** Similarité bigrammes (Dice) pour colorer en teinte chaude les blocs proches */
function wordSimilarity(a: string, b: string): number {
  if (a.length < 3 || b.length < 3) return 0;
  if (a.startsWith(b.slice(0, 4)) && b.length >= 4 && a.length >= 4) return 0.72;
  const bigramsA = new Set<string>();
  for (let i = 0; i < a.length - 1; i++) bigramsA.add(a.slice(i, i + 2));
  let overlap = 0;
  const totalB = b.length - 1;
  for (let i = 0; i < totalB; i++) {
    if (bigramsA.has(b.slice(i, i + 2))) overlap += 1;
  }
  return (2 * overlap) / (bigramsA.size + totalB);
}

/** Retire les parenthèses de désambiguïsation Wikipédia du titre à trouver (ex: "Mars (planète)" -> "Mars") */
function cleanDisplayTitle(rawTitle: string): string {
  return rawTitle.replace(/\s*\([^)]*\)\s*/g, "").trim();
}

export function WikiCaviardeGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const wikiTitle = useMemo(
    () => seededPick(ALL_ARTICLES, `wiki-caviarde:${seed}`),
    [seed]
  );
  const displayTitle = useMemo(() => cleanDisplayTitle(wikiTitle), [wikiTitle]);

  const [extract, setExtract] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [inputVal, setInputVal] = useState("");
  const [guesses, setGuesses] = useState<string[]>([]);
  const [revealedIds, setRevealedIds] = useState<Set<number>>(new Set());
  const [freshIds, setFreshIds] = useState<Set<number>>(new Set());
  const [warmHints, setWarmHints] = useState<
    Record<number, { word: string; score: number }>
  >({});
  const [finished, setFinished] = useState(false);
  const [won, setWon] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Charge l'extrait réel via l'API Wikipédia FR
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setGuesses([]);
    setRevealedIds(new Set());
    setFreshIds(new Set());
    setWarmHints({});
    setFinished(false);
    setWon(false);
    setInputVal("");
    startedAtRef.current = Date.now();

    const url = `https://fr.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&format=json&origin=*&titles=${encodeURIComponent(wikiTitle)}`;

    fetch(url)
      .then((res) => res.json())
      .then(
        (data: {
          query?: { pages?: Record<string, { extract?: string }> };
        }) => {
          if (cancelled) return;
          const pages = data.query?.pages;
          const firstPage = pages ? Object.values(pages)[0] : undefined;
          const rawText = firstPage?.extract?.trim();
          if (rawText && rawText.length > 60) {
            // Limite à ~170 mots pour un rythme de jeu idéal
            const trimmed = rawText.split(/\s+/).slice(0, 170).join(" ");
            setExtract(trimmed);
          } else {
            setExtract(
              `${displayTitle} est un sujet majeur de l'encyclopédie Wikipédia francophone, reconnu dans l'histoire, la culture et les sciences contemporaines.`
            );
          }
          setLoading(false);
          setTimeout(() => inputRef.current?.focus(), 60);
        }
      )
      .catch(() => {
        if (cancelled) return;
        setExtract(
          `${displayTitle} est un sujet incontournable de l'encyclopédie Wikipédia, étudié à travers le monde pour son importance historique et culturelle.`
        );
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [wikiTitle, displayTitle]);

  const { titleTokens, bodyTokens, titleWordIds } = useMemo(() => {
    const tTokens = tokenize(displayTitle, true, 0);
    const bTokens = tokenize(extract ?? "", false, tTokens.length + 10);
    const tWordIds = tTokens
      .filter((t) => t.isWord && t.norm.length >= 2)
      .map((t) => t.id);
    return {
      titleTokens: tTokens,
      bodyTokens: bTokens,
      titleWordIds: tWordIds,
    };
  }, [displayTitle, extract]);

  const allTokens = useMemo(
    () => [...titleTokens, ...bodyTokens],
    [titleTokens, bodyTokens]
  );

  const finalize = (isWin: boolean, guessCount: number) => {
    setFinished(true);
    setWon(isWin);
    const durationMs = Date.now() - startedAtRef.current;
    const score = isWin
      ? Math.max(350, Math.min(1000, Math.round(1000 - Math.max(0, guessCount - 8) * 14)))
      : 0;

    if (isWin) {
      sfx.playSuccess();
    } else {
      sfx.playError();
    }

    setPendingResult({
      gameId: WIKI_CAVIARDE_CONFIG.id,
      mode,
      seed,
      normalizedScore: score,
      won: isWin,
      durationMs,
      primaryMetric: isWin ? `${guessCount} mots` : "Abandon",
      tieBreaker: isWin ? guessCount : 999,
      sharePattern: isWin ? `📄 Wiki-Caviardé trouvé en ${guessCount} essais` : "📄 Abandon",
      answerRevealed: displayTitle,
      rounds: [
        {
          label: "Wiki-Caviardé",
          score,
          won: isWin,
          metric: isWin ? `${guessCount} essais` : "Abandon",
        },
      ],
      completedAt: new Date().toISOString(),
    });
  };

  const handleSubmitWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (finished || loading) return;
    const raw = inputVal.trim();
    const norm = normalizeToken(raw);
    setInputVal("");
    if (!norm) return;

    const nextGuesses = [raw, ...guesses];
    setGuesses(nextGuesses);

    const nextRevealed = new Set(revealedIds);
    const newlyFound = new Set<number>();
    const nextWarm = { ...warmHints };

    for (const tok of allTokens) {
      if (!tok.isWord || nextRevealed.has(tok.id)) continue;
      if (isExactWordMatch(norm, tok.norm)) {
        nextRevealed.add(tok.id);
        newlyFound.add(tok.id);
        delete nextWarm[tok.id];
      } else {
        const sim = wordSimilarity(norm, tok.norm);
        if (sim >= 0.52) {
          const prev = nextWarm[tok.id];
          if (!prev || sim > prev.score) {
            nextWarm[tok.id] = { word: raw, score: sim };
          }
        }
      }
    }

    setRevealedIds(nextRevealed);
    setFreshIds(newlyFound);
    setWarmHints(nextWarm);

    if (newlyFound.size > 0) {
      sfx.playPop();
      setTimeout(() => setFreshIds(new Set()), 650);
    }

    // Victoire si tous les mots clés du titre sont découverts
    if (
      titleWordIds.length > 0 &&
      titleWordIds.every((id) => nextRevealed.has(id))
    ) {
      finalize(true, nextGuesses.length);
    }
  };

  const renderToken = (tok: Token, indexInDoc: number) => {
    if (!tok.isWord) {
      return <span key={tok.id}>{tok.text}</span>;
    }

    const isRevealed = finished || revealedIds.has(tok.id);
    const isFresh = freshIds.has(tok.id);
    const warm = warmHints[tok.id];

    if (isRevealed) {
      return (
        <motion.span
          key={tok.id}
          initial={
            finished && !revealedIds.has(tok.id)
              ? { opacity: 0, backgroundColor: "#FACC15" }
              : isFresh
                ? { backgroundColor: "#FDE047", scale: 1.08 }
                : false
          }
          animate={{
            opacity: 1,
            backgroundColor: isFresh ? "#FEF08A" : "transparent",
            scale: 1,
          }}
          transition={{
            delay:
              finished && !revealedIds.has(tok.id)
                ? Math.min(1.1, indexInDoc * 0.008)
                : 0,
            duration: 0.35,
          }}
          className="inline-block rounded px-0.5 font-medium text-[#181A1F]"
        >
          {tok.text}
        </motion.span>
      );
    }

    // Bloc caviardé proportionnel à la longueur du mot
    const widthCh = Math.max(2, Math.min(16, tok.text.length));
    return (
      <span
        key={tok.id}
        title={warm ? `Proche : ${warm.word}` : `${tok.text.length} lettres`}
        style={{
          minWidth: `${widthCh * 0.62}em`,
          backgroundColor: warm
            ? warm.score > 0.68
              ? "#C25918"
              : "#854D0E"
            : "#1C1E22",
        }}
        className="mx-[1px] inline-flex h-[1.15em] items-center justify-center rounded-[3px] px-1 align-middle font-mono text-[10px] font-bold text-[#FEF3C7] select-none transition-colors duration-200"
      >
        {warm ? warm.word.slice(0, Math.max(3, tok.text.length)) : ""}
      </span>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 text-[#1C1E22]">
      {/* Barre dossier déclassifié */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded border-2 border-[#78350F] bg-[#FBF8F1] px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-wider text-[#78350F]">
            DOSSIER CAVIARDÉ
          </span>
          {playerName ? (
            <span className="rounded border border-[#D4CBB8] bg-[#EAE3D3] px-2.5 py-1 font-mono text-xs font-semibold">
              {playerName}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-[#5C5343]">
            {guesses.length} essai{guesses.length > 1 ? "s" : ""}
          </span>
          {!finished ? (
            <button
              type="button"
              onClick={() => finalize(false, guesses.length)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#C7BDA8] bg-[#FBF8F1] px-2.5 py-1 font-mono text-xs font-semibold text-[#5C5343] hover:border-[#B82538] hover:text-[#B82538]"
            >
              <Flag size={12} />
              <span>Abandonner</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Champ de saisie */}
      <form onSubmit={handleSubmitWord} className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={inputVal}
          disabled={finished || loading}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder="Proposez un mot (ex: France, guerre, planète, film...)"
          autoComplete="off"
          className="flex-1 rounded-xl border-2 border-[#1C1E22] bg-[#FBF8F1] px-4 py-2.5 font-mono text-sm font-semibold text-[#1C1E22] placeholder:text-[#7A7162] focus:border-[#B45309] focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={finished || loading}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#1C1E22] bg-[#B45309] px-4 py-2.5 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#78350F] active:translate-y-[2px] disabled:opacity-45"
        >
          <Send size={15} />
          <span>Tester</span>
        </button>
      </form>

      {pendingResult ? (
        <GameContinueBar
          label={continueLabel ?? "Voir le score final"}
          summary={
            pendingResult.won
              ? `Article « ${displayTitle} » déclassifié en ${guesses.length} essais !`
              : `Article révélé : « ${displayTitle} »`
          }
          subtext="Prenez le temps de lire l'article complet ci-dessous avant de continuer."
          tone="light"
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}

      {/* Feuille d'archive Wikipédia */}
      <article className="rounded-2xl border-2 border-[#1C1E22] bg-[#FBF8F1] p-5 shadow-[0_6px_0_0_#1C1E22] sm:p-7">
        {loading ? (
          <p className="py-10 text-center font-mono text-sm text-[#7A7162]">
            Chargement de l&apos;article Wikipédia FR...
          </p>
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between border-b-2 border-[#1C1E22] pb-3">
              <h2 className="font-serif text-2xl font-bold leading-snug sm:text-3xl">
                {titleTokens.map((t, i) => renderToken(t, i))}
              </h2>
              {won ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#16803C] px-2.5 py-1 font-mono text-xs font-bold text-white">
                  <Sparkles size={13} />
                  DÉCLASSIFIÉ
                </span>
              ) : null}
            </div>

            <p className="font-serif text-base leading-8 text-[#1C1E22]">
              {bodyTokens.map((t, i) => renderToken(t, i + titleTokens.length))}
            </p>
          </>
        )}
      </article>

      {/* Derniers mots testés */}
      {guesses.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {guesses.slice(0, 12).map((g, i) => (
            <span
              key={`${g}-${i}`}
              className="rounded-md border border-[#D4CBB8] bg-[#FBF8F1] px-2 py-0.5 font-mono text-xs text-[#5C5343]"
            >
              {g}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
