"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CornerDownLeft, Delete, HelpCircle, Lightbulb } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import { WORDLE_FR_CONFIG } from "./config";
import {
  isValidGuess,
  normalizeFrenchWord,
  pickWordForSeed,
  type WordleThemeId,
} from "./words";
import {
  buildKeyboardStates,
  buildSharePattern,
  computeWordleScore,
  evaluateGuess,
  MAX_ATTEMPTS,
  type LetterState,
} from "./engine";

const AZERTY_ROWS = [
  ["A", "Z", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["Q", "S", "D", "F", "G", "H", "J", "K", "L", "M"],
  ["ENTER", "W", "X", "C", "V", "B", "N", "BACKSPACE"],
] as const;

export function WordleGame({
  seed,
  mode,
  variantId = "classique",
  continueLabel,
  onVariantChange,
  playerName,
  onComplete,
}: GameProps) {
  const themeId = (variantId as WordleThemeId) || "classique";
  const targetEntry = useMemo(
    () => pickWordForSeed(themeId, seed),
    [themeId, seed]
  );
  const targetWord = targetEntry.word;
  const wordLength = targetWord.length;

  const [guesses, setGuesses] = useState<string[]>([]);
  const [evaluations, setEvaluations] = useState<LetterState[][]>([]);
  const [currentInput, setCurrentInput] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [shakeRow, setShakeRow] = useState<number | null>(null);
  const [revealingRow, setRevealingRow] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Réinitialise l'état si la seed ou la variante change
  useEffect(() => {
    setGuesses([]);
    setEvaluations([]);
    setCurrentInput("");
    setToast(null);
    setShakeRow(null);
    setRevealingRow(null);
    setFinished(false);
    setPendingResult(null);
    setShowHint(false);
    startedAtRef.current = Date.now();
  }, [seed, themeId]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 1800);
  }, []);

  const triggerShake = useCallback((rowIdx: number) => {
    setShakeRow(rowIdx);
    setTimeout(() => setShakeRow(null), 380);
  }, []);

  const keyboardStates = useMemo(
    () => buildKeyboardStates(guesses, evaluations),
    [guesses, evaluations]
  );

  const submitGuess = useCallback(() => {
    if (finished || revealingRow !== null) return;

    if (currentInput.length < wordLength) {
      sfx.playError();
      triggerShake(guesses.length);
      showToast(`Il faut ${wordLength} lettres`);
      return;
    }

    if (!isValidGuess(currentInput, themeId, targetWord)) {
      sfx.playError();
      triggerShake(guesses.length);
      showToast("Mot absent du dictionnaire");
      return;
    }

    sfx.playFlip();
    const rowIdx = guesses.length;
    const rowEval = evaluateGuess(currentInput, targetWord);
    const nextGuesses = [...guesses, currentInput];
    const nextEvaluations = [...evaluations, rowEval];

    setGuesses(nextGuesses);
    setEvaluations(nextEvaluations);
    setCurrentInput("");
    setRevealingRow(rowIdx);

    const won = currentInput === targetWord;
    const lost = !won && nextGuesses.length >= MAX_ATTEMPTS;

    // Durée de l'animation de retournement en cascade
    const revealDuration = wordLength * 95 + 320;

    setTimeout(() => {
      setRevealingRow(null);
      if (won || lost) {
        if (won) sfx.playSuccess();
        else sfx.playError();

        setFinished(true);
        const durationMs = Date.now() - startedAtRef.current;
        const normalizedScore = computeWordleScore(
          won,
          nextGuesses.length,
          durationMs,
          nextEvaluations,
          wordLength
        );
        const variantLabel =
          WORDLE_FR_CONFIG.variants?.find((v) => v.id === themeId)?.label ??
          "Classique";

        setPendingResult({
          gameId: WORDLE_FR_CONFIG.id,
          variantId: themeId,
          mode,
          seed,
          normalizedScore,
          won,
          durationMs,
          primaryMetric: won ? `${nextGuesses.length}/${MAX_ATTEMPTS} essais` : "Échec",
          tieBreaker: won ? nextGuesses.length : MAX_ATTEMPTS + 1,
          sharePattern: buildSharePattern(nextEvaluations),
          answerRevealed: targetEntry.display,
          rounds: [
            {
              label: `Wordle ${variantLabel}`,
              score: normalizedScore,
              won,
              metric: won ? `${nextGuesses.length}/${MAX_ATTEMPTS}` : "X/6",
            },
          ],
          completedAt: new Date().toISOString(),
        });
      }
    }, revealDuration);
  }, [
    finished,
    revealingRow,
    currentInput,
    wordLength,
    guesses,
    evaluations,
    themeId,
    targetWord,
    targetEntry.display,
    mode,
    seed,
    showToast,
    triggerShake,
  ]);

  const handleKey = useCallback(
    (key: string) => {
      if (finished || revealingRow !== null) return;

      if (key === "ENTER") {
        submitGuess();
        return;
      }

      if (key === "BACKSPACE") {
        setCurrentInput((prev) => prev.slice(0, -1));
        return;
      }

      const normalized = normalizeFrenchWord(key);
      if (normalized.length === 1) {
        setCurrentInput((prev) => {
          if (prev.length < wordLength) {
            sfx.playPop();
            return prev + normalized;
          }
          return prev;
        });
      }
    },
    [finished, revealingRow, submitGuess, wordLength]
  );

  // Écoute clavier physique
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
      ) {
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        handleKey("ENTER");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleKey("BACKSPACE");
      } else if (e.key.length === 1) {
        const norm = normalizeFrenchWord(e.key);
        if (norm.length === 1) {
          e.preventDefault();
          handleKey(norm);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleKey]);

  const tileStyleForState = (state: LetterState, hasLetter: boolean) => {
    if (state === "correct") {
      return "bg-[var(--state-success)] text-white border-[var(--state-success-shadow)] shadow-[0_3px_0_0_var(--state-success-shadow)]";
    }
    if (state === "present") {
      return "bg-[var(--state-warning)] text-white border-[var(--state-warning-shadow)] shadow-[0_3px_0_0_var(--state-warning-shadow)]";
    }
    if (state === "absent") {
      return "bg-[var(--tile-absent)] text-white border-[var(--tile-absent-shadow)] shadow-[0_3px_0_0_var(--tile-absent-shadow)]";
    }
    if (hasLetter) {
      return "bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-strong)] shadow-[0_2px_0_0_var(--border-strong)] animate-pop";
    }
    return "bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-soft)]";
  };

  const keyStyleForState = (state: LetterState | undefined) => {
    if (state === "correct") {
      return "bg-[var(--state-success)] text-white border-[var(--state-success-shadow)] shadow-[0_2px_0_0_var(--state-success-shadow)]";
    }
    if (state === "present") {
      return "bg-[var(--state-warning)] text-white border-[var(--state-warning-shadow)] shadow-[0_2px_0_0_var(--state-warning-shadow)]";
    }
    if (state === "absent") {
      return "bg-[var(--tile-absent)] text-white/85 border-[var(--tile-absent-shadow)] shadow-[0_2px_0_0_var(--tile-absent-shadow)]";
    }
    return "bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-strong)] shadow-[0_2px_0_0_var(--border-strong)] hover:bg-[var(--bg-subtle)]";
  };

  // Taille dynamique des tuiles selon la longueur du mot (5 à 8 lettres)
  const tileSizeClass =
    wordLength <= 5
      ? "h-12 w-12 text-2xl sm:h-14 sm:w-14 sm:text-2xl"
      : wordLength === 6
        ? "h-11 w-11 text-xl sm:h-13 sm:w-13 sm:text-2xl"
        : wordLength === 7
          ? "h-10 w-10 text-lg sm:h-12 sm:w-12 sm:text-xl"
          : "h-9 w-9 text-base sm:h-11 sm:w-11 sm:text-xl";

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center justify-between gap-4">
      {/* Barre supérieure compacte : sélecteur de thème + indice + aide */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        {onVariantChange ? (
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Thèmes Wordle"
          >
            {WORDLE_FR_CONFIG.variants?.map((variant) => {
              const active = variant.id === themeId;
              return (
                <button
                  key={variant.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onVariantChange(variant.id)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[var(--border-strong)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                      : "border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {variant.label}
                </button>
              );
            })}
          </div>
        ) : (
          <span className="rounded-lg border border-[var(--border-soft)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-secondary)]">
            {WORDLE_FR_CONFIG.variants?.find((v) => v.id === themeId)?.label} •{" "}
            {wordLength} lettres
          </span>
        )}

        <div className="flex items-center gap-1.5">
          {playerName ? (
            <span className="rounded-lg border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)]">
              Tour de {playerName}
            </span>
          ) : null}

          {targetEntry.hint ? (
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-soft)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            >
              <Lightbulb size={13} />
              <span>{showHint ? targetEntry.hint : "Indice"}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            aria-label="Afficher les règles"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            <HelpCircle size={15} />
          </button>
        </div>
      </div>

      {/* Règles dépliables */}
      <AnimatePresence>
        {showRules ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="w-full overflow-hidden"
          >
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-3.5 text-xs text-[var(--ink-secondary)]">
              <p className="font-semibold text-[var(--ink-primary)]">
                Devinez le mot de {wordLength} lettres en {MAX_ATTEMPTS} essais.
              </p>
              <p className="mt-1">
                Les accents sont normalisés automatiquement. Vert : lettre bien
                placée. Ambre : lettre présente ailleurs. Gris : lettre absente.
              </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Toast d'erreur / info */}
      <div className="h-7">
        <AnimatePresence>
          {toast ? (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="rounded-lg border-2 border-[var(--border-strong)] bg-[var(--ink-primary)] px-3 py-1 text-xs font-semibold text-[var(--bg-canvas)]"
            >
              {toast}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Grille de tuiles */}
      <div
        className="flex flex-col gap-1.5 sm:gap-2"
        role="grid"
        aria-label={`Grille Wordle ${wordLength} lettres`}
      >
        {Array.from({ length: MAX_ATTEMPTS }).map((_, rowIdx) => {
          const isSubmitted = rowIdx < guesses.length;
          const isCurrent = rowIdx === guesses.length && !finished;
          const rowWord = isSubmitted
            ? guesses[rowIdx]
            : isCurrent
              ? currentInput
              : "";
          const rowEval = evaluations[rowIdx];

          return (
            <div
              key={rowIdx}
              role="row"
              className={`flex justify-center gap-1.5 sm:gap-2 ${
                shakeRow === rowIdx ? "animate-shake" : ""
              }`}
            >
              {Array.from({ length: wordLength }).map((__, colIdx) => {
                const letter = rowWord[colIdx] ?? "";
                const state: LetterState = rowEval ? rowEval[colIdx] : "empty";
                const isFlipping = revealingRow === rowIdx;

                return (
                  <motion.div
                    key={colIdx}
                    role="gridcell"
                    initial={false}
                    animate={
                      isFlipping
                        ? {
                            rotateX: [0, 90, 0],
                          }
                        : { rotateX: 0 }
                    }
                    transition={
                      isFlipping
                        ? {
                            duration: 0.38,
                            delay: colIdx * 0.095,
                            ease: "easeInOut",
                          }
                        : { duration: 0.1 }
                    }
                    className={`flex items-center justify-center rounded-xl border-2 font-mono font-bold uppercase select-none ${tileSizeClass} ${tileStyleForState(
                      state,
                      Boolean(letter)
                    )}`}
                  >
                    {letter}
                  </motion.div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Clavier virtuel AZERTY tactile ou barre de fin persistante */}
      {pendingResult ? (
        <GameContinueBar
          label={continueLabel ?? "Voir le score final"}
          summary={
            pendingResult.won
              ? `Bravo ! Mot trouvé en ${guesses.length}/${MAX_ATTEMPTS}`
              : `Dommage ! Le mot était : ${targetEntry.display}`
          }
          subtext={`Score : ${pendingResult.normalizedScore}/1000`}
          onContinue={() => onComplete(pendingResult)}
        />
      ) : (
        <div
          className="mt-2 flex w-full max-w-lg flex-col gap-1.5 select-none"
          role="group"
          aria-label="Clavier virtuel AZERTY"
        >
          {AZERTY_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="flex w-full justify-center gap-1 sm:gap-1.5">
              {row.map((key) => {
                const isAction = key === "ENTER" || key === "BACKSPACE";
                const st = isAction ? undefined : keyboardStates[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleKey(key)}
                    disabled={finished}
                    aria-label={
                      key === "ENTER"
                        ? "Valider le mot"
                        : key === "BACKSPACE"
                          ? "Effacer une lettre"
                          : key
                    }
                    className={`flex h-12 cursor-pointer items-center justify-center rounded-lg border-2 font-mono text-sm font-bold transition-transform active:translate-y-[1px] disabled:opacity-50 sm:h-13 ${
                      isAction
                        ? "flex-[1.55] bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-strong)] shadow-[0_2px_0_0_var(--border-strong)] hover:brightness-95"
                        : `flex-1 ${keyStyleForState(st)}`
                    }`}
                  >
                    {key === "ENTER" ? (
                      <span className="inline-flex items-center gap-1 text-xs">
                        <CornerDownLeft size={15} />
                        <span className="hidden sm:inline">OK</span>
                      </span>
                    ) : key === "BACKSPACE" ? (
                      <Delete size={17} />
                    ) : (
                      key
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
