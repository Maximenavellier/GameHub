"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Flag, Footprints, Undo2 } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { seededPick } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import { WIKIRACE_CONFIG } from "./config";
import { WIKIRACE_PAIRS } from "./pairs";

interface ArticleBlock {
  kind: "p" | "h2";
  segments: Array<{ text: string; linkTitle?: string }>;
}

const FORBIDDEN_PREFIXES = [
  "Fichier:",
  "File:",
  "Spécial:",
  "Special:",
  "Aide:",
  "Catégorie:",
  "Portail:",
  "Modèle:",
  "Wikipédia:",
  "Discussion:",
  "Projet:",
  "Module:",
];

function normalizeWikiTitle(title: string): string {
  return decodeURIComponent(title.replace(/_/g, " "))
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parseWikiHtmlToBlocks(html: string): ArticleBlock[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  // Supprime les éléments parasites (infobox, références, boutons modifier, bandeaux)
  doc
    .querySelectorAll(
      ".infobox, .infobox_v2, .infobox_v3, .navbox, .bandeau-article, .mw-editsection, sup.reference, table, style, script, .thumb, .hatnote"
    )
    .forEach((el) => el.remove());

  const blocks: ArticleBlock[] = [];
  const elements = doc.querySelectorAll("p, h2");

  for (const el of Array.from(elements)) {
    if (blocks.length >= 24) break;

    if (el.tagName === "H2") {
      const headingText = el.textContent?.replace(/\[modifier.*?\]/gi, "").trim();
      if (
        !headingText ||
        /^(notes et références|voir aussi|liens externes|bibliographie|annexes)/i.test(
          headingText
        )
      ) {
        if (/^(notes et références|voir aussi|liens externes)/i.test(headingText ?? "")) {
          break;
        }
        continue;
      }
      blocks.push({ kind: "h2", segments: [{ text: headingText }] });
      continue;
    }

    const segments: Array<{ text: string; linkTitle?: string }> = [];
    const walk = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const t = node.textContent ?? "";
        if (t) segments.push({ text: t });
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const elem = node as HTMLElement;
      if (elem.tagName === "A") {
        const href = elem.getAttribute("href") ?? "";
        const isRed = elem.classList.contains("new");
        if (href.startsWith("/wiki/") && !isRed) {
          const rawTarget = decodeURIComponent(href.slice(6).split("#")[0]).replace(
            /_/g,
            " "
          );
          const forbidden = FORBIDDEN_PREFIXES.some((p) =>
            rawTarget.startsWith(p)
          );
          const linkText = elem.textContent ?? "";
          if (!forbidden && linkText) {
            segments.push({ text: linkText, linkTitle: rawTarget });
            return;
          }
        }
      }
      for (const child of Array.from(elem.childNodes)) {
        walk(child);
      }
    };

    walk(el);
    const fullText = segments.map((s) => s.text).join("").trim();
    if (fullText.length > 25) {
      blocks.push({ kind: "p", segments });
    }
  }

  return blocks;
}

export function WikiRaceGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const pair = useMemo(
    () => seededPick(WIKIRACE_PAIRS, `wikirace:${seed}`),
    [seed]
  );

  const [pathHistory, setPathHistory] = useState<string[]>([pair.start]);
  const [blocks, setBlocks] = useState<ArticleBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const currentPage = pathHistory[pathHistory.length - 1];
  const clicks = pathHistory.length - 1;

  useEffect(() => {
    setPathHistory([pair.start]);
    setFinished(false);
    setPendingResult(null);
    setErrorMsg(null);
    startedAtRef.current = Date.now();
  }, [pair]);

  const finishRace = useCallback(
    (won: boolean, finalHistory: string[]) => {
      setFinished(true);
      const totalClicks = Math.max(0, finalHistory.length - 1);
      const durationMs = Date.now() - startedAtRef.current;
      const score = won
        ? Math.max(250, Math.min(1000, 1000 - Math.max(0, totalClicks - 2) * 85))
        : 0;

      if (won) {
        sfx.playSuccess();
      } else {
        sfx.playError();
      }

      setPendingResult({
        gameId: WIKIRACE_CONFIG.id,
        mode,
        seed,
        normalizedScore: score,
        won,
        durationMs,
        primaryMetric: won
          ? `${totalClicks} clic${totalClicks > 1 ? "s" : ""}`
          : "Abandon",
        tieBreaker: won ? totalClicks : 999,
        sharePattern: `${pair.start} → ${pair.target} (${totalClicks} clics)`,
        answerRevealed: finalHistory.join(" → "),
        rounds: [
          {
            label: `${pair.start} → ${pair.target}`,
            score,
            won,
            metric: won ? `${totalClicks} clics` : "Abandon",
          },
        ],
        completedAt: new Date().toISOString(),
      });
    },
    [mode, seed, pair.start, pair.target]
  );

  // Charge l'article Wikipédia courant
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    const url = `https://fr.wikipedia.org/w/api.php?action=parse&prop=text|displaytitle&redirects=1&format=json&origin=*&page=${encodeURIComponent(currentPage)}`;

    fetch(url)
      .then((res) => res.json())
      .then((data: { parse?: { text?: { "*"?: string }; title?: string } }) => {
        if (cancelled) return;
        const html = data.parse?.text?.["*"];
        if (!html) {
          setErrorMsg("Impossible de charger cette page Wikipédia.");
          setBlocks([]);
        } else {
          setBlocks(parseWikiHtmlToBlocks(html));
          scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
        }
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setErrorMsg("Connexion à Wikipédia FR indisponible.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentPage]);

  const handleLinkClick = (targetTitle: string) => {
    if (finished || loading) return;
    sfx.playPop();
    const nextHistory = [...pathHistory, targetTitle];
    setPathHistory(nextHistory);

    if (normalizeWikiTitle(targetTitle) === normalizeWikiTitle(pair.target)) {
      finishRace(true, nextHistory);
    }
  };

  const handleBack = () => {
    if (finished || pathHistory.length <= 1) return;
    setPathHistory((prev) => prev.slice(0, -1));
  };

  const runnerPct = finished ? 96 : Math.min(82, 8 + clicks * 11);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3.5 text-[#111827]">
      {/* Barre de progression "Course" + Fil d'Ariane animé */}
      <div className="rounded-2xl border-2 border-[#1E3A8A] bg-white p-4 shadow-[0_5px_0_0_#1E3A8A]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="rounded-lg bg-[#EFF6FF] px-2.5 py-1 text-[#1D4ED8]">
              Départ : {pair.start}
            </span>
            <ArrowRight size={14} className="text-[#64748B]" />
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] px-2.5 py-1 text-white">
              <Flag size={12} />
              Cible : {pair.target}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {playerName ? (
              <span className="rounded-lg bg-[#E8EDF5] px-2 py-0.5 text-xs font-semibold text-[#1E3A8A]">
                {playerName}
              </span>
            ) : null}
            <span className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-bold text-[#1D4ED8]">
              {clicks} clic{clicks > 1 ? "s" : ""}
            </span>
          </div>
        </div>

        {/* Piste de course avec coureur animé */}
        <div className="relative mt-3 h-7 rounded-full border border-[#CBD5E1] bg-[#F1F5F9] px-3">
          <div className="flex h-full items-center justify-between">
            <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" />
            <Flag size={14} className="text-[#16803C]" />
          </div>

          <motion.div
            animate={{ left: `${runnerPct}%` }}
            transition={{ type: "spring", stiffness: 180, damping: 20 }}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#1E3A8A] bg-[#FACC15] text-[#111827] shadow-sm">
              <Footprints size={13} />
            </span>
          </motion.div>
        </div>

        {/* Fil d'Ariane + Actions */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 text-xs text-[#475569]">
            {pathHistory.slice(-4).map((p, idx, arr) => (
              <span key={`${p}-${idx}`} className="inline-flex items-center gap-1">
                <span
                  className={
                    idx === arr.length - 1
                      ? "font-bold text-[#111827]"
                      : "text-[#64748B]"
                  }
                >
                  {p}
                </span>
                {idx < arr.length - 1 ? <span>/</span> : null}
              </span>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={finished || pathHistory.length <= 1}
              onClick={handleBack}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#334155] hover:border-[#1E3A8A] disabled:opacity-40"
            >
              <Undo2 size={13} />
              <span>Retour</span>
            </button>
            {!finished ? (
              <button
                type="button"
                onClick={() => finishRace(false, pathHistory)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#64748B] hover:border-[#DC2626] hover:text-[#DC2626]"
              >
                Abandonner
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Feuille encyclopédique interactive avec transition fluide */}
      {pendingResult ? (
        <GameContinueBar
          label={continueLabel ?? "Voir le score final"}
          summary={
            pendingResult.won
              ? `Objectif « ${pair.target} » atteint en ${pendingResult.primaryMetric} !`
              : `Course interrompue (${pathHistory.length - 1} clics)`
          }
          subtext={`Parcours : ${pathHistory.join(" → ")}`}
          tone="light"
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}

      <div
        ref={scrollRef}
        className="h-[54dvh] min-h-[340px] overflow-y-auto rounded-2xl border-2 border-[#CBD5E1] bg-white p-5 shadow-sm sm:p-7"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.2 }}
          >
            <h2 className="border-b-2 border-[#E2E8F0] pb-2 font-serif text-2xl font-bold text-[#111827] sm:text-3xl">
              {currentPage}
            </h2>

            {loading ? (
              <p className="py-12 text-center font-mono text-sm text-[#64748B]">
                Chargement de l&apos;article...
              </p>
            ) : errorMsg ? (
              <p className="py-12 text-center text-sm text-[#DC2626]">
                {errorMsg}
              </p>
            ) : (
              <div className="mt-4 space-y-3.5 text-sm leading-7 text-[#1F2937] sm:text-[15px]">
                {blocks.map((block, bIdx) =>
                  block.kind === "h2" ? (
                    <h3
                      key={bIdx}
                      className="pt-2 font-serif text-lg font-bold text-[#111827]"
                    >
                      {block.segments[0]?.text}
                    </h3>
                  ) : (
                    <p key={bIdx}>
                      {block.segments.map((seg, sIdx) =>
                        seg.linkTitle ? (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={() => handleLinkClick(seg.linkTitle!)}
                            className="inline cursor-pointer font-medium text-[#2563EB] underline decoration-[#2563EB]/40 underline-offset-2 transition-colors hover:bg-[#EFF6FF] hover:text-[#1D4ED8] hover:decoration-[#1D4ED8]"
                          >
                            {seg.text}
                          </button>
                        ) : (
                          <span key={sIdx}>{seg.text}</span>
                        )
                      )}
                    </p>
                  )
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
