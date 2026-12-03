"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Shuffle, X } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { seededPick, seededShuffle } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import gridsData from "./grids.json";
import { CONNEXIONS_CONFIG } from "./config";

interface ConnectionGroup {
  difficulty: 0 | 1 | 2 | 3;
  title: string;
  words: [string, string, string, string];
}

interface ConnectionGrid {
  id: string;
  groups: [ConnectionGroup, ConnectionGroup, ConnectionGroup, ConnectionGroup];
}

const ALL_GRIDS = gridsData as unknown as ConnectionGrid[];
const MAX_MISTAKES = 4;

const GROUP_COLORS: Record<
  0 | 1 | 2 | 3,
  { bg: string; border: string; text: string; emoji: string }
> = {
  0: { bg: "#F4D35E", border: "#B79218", text: "#2C2306", emoji: "🟨" },
  1: { bg: "#8CC084", border: "#3F7A38", text: "#102B0E", emoji: "🟩" },
  2: { bg: "#8BB8E8", border: "#2F669E", text: "#0D243C", emoji: "🟦" },
  3: { bg: "#B89ED8", border: "#6C4A94", text: "#231238", emoji: "🟪" },
};

export function ConnexionsGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const grid = useMemo(
    () => seededPick(ALL_GRIDS, `connexions:${seed}`),
    [seed]
  );

  const initialWords = useMemo(
    () =>
      seededShuffle(
        grid.groups.flatMap((g) => g.words),
        `connexions-shuffle:${seed}`
      ),
    [grid, seed]
  );

  const [remainingWords, setRemainingWords] = useState<string[]>(initialWords);
  const [solvedGroups, setSolvedGroups] = useState<ConnectionGroup[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [triedSets, setTriedSets] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [hopping, setHopping] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [historyPattern, setHistoryPattern] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setRemainingWords(initialWords);
    setSolvedGroups([]);
    setSelected([]);
    setMistakes(0);
    setTriedSets([]);
    setToast(null);
    setHopping(false);
    setShaking(false);
    setHistoryPattern([]);
    setFinished(false);
    setPendingResult(null);
    startedAtRef.current = Date.now();
  }, [initialWords]);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 1900);
  };

  const toggleWord = (word: string) => {
    if (finished || hopping) return;
    setSelected((prev) => {
      if (prev.includes(word)) return prev.filter((w) => w !== word);
      if (prev.length >= 4) return prev;
      return [...prev, word];
    });
  };

  const handleShuffle = () => {
    if (finished || hopping) return;
    setRemainingWords((prev) => [...prev].sort(() => Math.random() - 0.5));
  };

  const getWordDifficultyEmoji = (word: string): string => {
    const found = grid.groups.find((g) => g.words.includes(word));
    return found ? GROUP_COLORS[found.difficulty].emoji : "⬜";
  };

  const finalize = (won: boolean, finalMistakes: number, patternLines: string[]) => {
    setFinished(true);
    const durationMs = Date.now() - startedAtRef.current;
    const score = won
      ? Math.max(450, 1000 - finalMistakes * 135)
      : Math.round((solvedGroups.length / 4) * 300);

    if (won) {
      sfx.playSuccess();
    } else {
      sfx.playError();
    }

    setPendingResult({
      gameId: CONNEXIONS_CONFIG.id,
      mode,
      seed,
      normalizedScore: score,
      won,
      durationMs,
      primaryMetric: won
        ? `${finalMistakes} erreur${finalMistakes > 1 ? "s" : ""}`
        : `${solvedGroups.length}/4 groupes`,
      tieBreaker: won ? finalMistakes : 99,
      sharePattern: patternLines.join("\n"),
      answerRevealed: grid.groups.map((g) => g.title).join(" • "),
      rounds: [
        {
          label: "Connexions",
          score,
          won,
          metric: won ? `${finalMistakes} err.` : `${solvedGroups.length}/4`,
        },
      ],
      completedAt: new Date().toISOString(),
    });
  };

  const handleSubmit = () => {
    if (selected.length !== 4 || finished || hopping) return;

    const sig = [...selected].sort().join("|");
    if (triedSets.includes(sig)) {
      showToast("Combinaison déjà essayée !");
      return;
    }
    setTriedSets((prev) => [...prev, sig]);

    // Lance la vague de saut des 4 tuiles sélectionnées
    setHopping(true);
    const patternRow = selected.map(getWordDifficultyEmoji).join("");
    const nextHistory = [...historyPattern, patternRow];
    setHistoryPattern(nextHistory);

    setTimeout(() => {
      setHopping(false);
      const matchedGroup = grid.groups.find((g) =>
        g.words.every((w) => selected.includes(w))
      );

      if (matchedGroup) {
        sfx.playPop();
        const nextSolved = [...solvedGroups, matchedGroup];
        const nextRemaining = remainingWords.filter(
          (w) => !matchedGroup.words.includes(w)
        );
        setSolvedGroups(nextSolved);
        setRemainingWords(nextRemaining);
        setSelected([]);

        if (nextSolved.length === 4) {
          finalize(true, mistakes, nextHistory);
        }
      } else {
        sfx.playError();
        // Vérifie si "Presque ! 3/4"
        const isOneAway = grid.groups.some(
          (g) => g.words.filter((w) => selected.includes(w)).length === 3
        );
        const nextMistakes = mistakes + 1;
        setMistakes(nextMistakes);
        setShaking(true);
        setTimeout(() => setShaking(false), 380);

        if (isOneAway) {
          showToast("Presque ! 3/4");
        } else {
          showToast("Pas de lien commun");
        }

        if (nextMistakes >= MAX_MISTAKES) {
          // Révèle les catégories restantes
          const solvedIds = new Set(solvedGroups.map((g) => g.title));
          const missing = grid.groups.filter((g) => !solvedIds.has(g.title));
          setSolvedGroups([...solvedGroups, ...missing]);
          setRemainingWords([]);
          setSelected([]);
          finalize(false, nextMistakes, nextHistory);
        }
      }
    }, 460);
  };

  const mistakesLeft = MAX_MISTAKES - mistakes;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 text-[#181A1F]">
      {/* En-tête éditorial */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-[#595E6B]">
          Formez 4 groupes de 4 mots partageant un point commun.
        </p>

        <div className="flex items-center gap-2">
          {playerName ? (
            <span className="rounded-lg border border-[#D8D3C8] bg-[#F2EDE3] px-2.5 py-1 text-xs font-semibold text-[#181A1F]">
              Tour de {playerName}
            </span>
          ) : null}

          <div
            className="flex items-center gap-1.5 rounded-xl border border-[#D8D3C8] bg-white px-3 py-1.5"
            aria-label={`${mistakesLeft} erreurs restantes`}
          >
            <span className="text-xs font-semibold text-[#595E6B]">Essais</span>
            <div className="flex items-center gap-1">
              {Array.from({ length: MAX_MISTAKES }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2.5 w-2.5 rounded-full transition-colors ${
                    i < mistakesLeft ? "bg-[#181A1F]" : "bg-[#D8D3C8]"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Toast */}
      <div className="flex h-7 items-center justify-center">
        <AnimatePresence>
          {toast ? (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="rounded-lg border-2 border-[#181A1F] bg-[#181A1F] px-3.5 py-1 text-xs font-bold text-white"
            >
              {toast}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Bandeaux de catégories fusionnées */}
      <div className="flex flex-col gap-2">
        <AnimatePresence>
          {solvedGroups.map((group) => {
            const c = GROUP_COLORS[group.difficulty];
            return (
              <motion.div
                key={group.title}
                layout
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="rounded-xl border-2 px-4 py-3 text-center"
                style={{
                  backgroundColor: c.bg,
                  borderColor: c.border,
                  color: c.text,
                }}
              >
                <p className="font-display text-sm font-bold uppercase tracking-wide">
                  {group.title}
                </p>
                <p className="mt-0.5 font-mono text-xs font-semibold opacity-90">
                  {group.words.join(" • ")}
                </p>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Grille 4x4 des tuiles restantes */}
        {remainingWords.length > 0 ? (
          <div
            className={`grid grid-cols-4 gap-2 ${shaking ? "animate-shake" : ""}`}
          >
            {remainingWords.map((word) => {
              const selIdx = selected.indexOf(word);
              const isSelected = selIdx !== -1;

              return (
                <motion.button
                  key={word}
                  layout
                  type="button"
                  onClick={() => toggleWord(word)}
                  animate={
                    hopping && isSelected
                      ? { y: [0, -10, 0] }
                      : { y: 0 }
                  }
                  transition={
                    hopping && isSelected
                      ? { delay: selIdx * 0.08, duration: 0.3, ease: "easeOut" }
                      : { duration: 0.18 }
                  }
                  className={`flex min-h-[64px] cursor-pointer items-center justify-center rounded-xl border-2 px-2 py-2 text-center font-display text-xs font-bold uppercase leading-tight transition-colors select-none sm:min-h-[72px] sm:text-sm ${
                    isSelected
                      ? "border-[#181A1F] bg-[#181A1F] text-[#FAF7F2] shadow-[0_3px_0_0_#4B5563]"
                      : "border-[#D8D3C8] bg-[#F3EFE6] text-[#181A1F] shadow-[0_3px_0_0_#D8D3C8] hover:border-[#181A1F] hover:bg-white"
                  }`}
                >
                  {word}
                </motion.button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Contrôles bas */}
      {!finished ? (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#181A1F] bg-white px-4 py-2 font-display text-xs font-bold text-[#181A1F] shadow-[0_3px_0_0_#181A1F] active:translate-y-[2px]"
          >
            <Shuffle size={14} />
            <span>Mélanger</span>
          </button>

          <button
            type="button"
            disabled={selected.length === 0}
            onClick={() => setSelected([])}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#D8D3C8] bg-white px-4 py-2 font-display text-xs font-bold text-[#595E6B] hover:border-[#181A1F] hover:text-[#181A1F] disabled:opacity-45"
          >
            <X size={14} />
            <span>Tout désélectionner</span>
          </button>

          <button
            type="button"
            disabled={selected.length !== 4 || hopping}
            onClick={handleSubmit}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#181A1F] bg-[#2558F5] px-5 py-2 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#1638A8] active:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Check size={15} />
            <span>Valider</span>
          </button>
        </div>
      ) : null}

      {pendingResult ? (
        <GameContinueBar
          label={continueLabel ?? "Voir le score final"}
          summary={
            pendingResult.won
              ? `Grille résolue (${pendingResult.primaryMetric}) — ${pendingResult.normalizedScore}/1000`
              : `Catégories révélées (${pendingResult.primaryMetric})`
          }
          tone="light"
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}
    </div>
  );
}
