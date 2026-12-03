"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Check, Send, Tag } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { seededPick } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import productsData from "./products.json";
import { JUSTE_PRIX_CONFIG } from "./config";

interface ProductItem {
  id: string;
  name: string;
  detail: string;
  category: string;
  price: number;
}

const ALL_PRODUCTS = productsData as ProductItem[];
const MAX_ATTEMPTS = 6;

interface PriceGuess {
  value: number;
  diffPct: number; // négatif si trop bas, positif si trop haut
  absPct: number;
  status: "win" | "hot" | "warm" | "cold";
}

function formatEur(n: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: n < 50 ? 2 : 0,
  }).format(n);
}

export function JustePrixGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const product = useMemo(
    () => seededPick(ALL_PRODUCTS, `juste-prix:${seed}`),
    [seed]
  );

  const [inputVal, setInputVal] = useState("");
  const [guesses, setGuesses] = useState<PriceGuess[]>([]);
  const [finished, setFinished] = useState(false);
  const [won, setWon] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setInputVal("");
    setGuesses([]);
    setFinished(false);
    setWon(false);
    setPendingResult(null);
    startedAtRef.current = Date.now();
    setTimeout(() => inputRef.current?.focus(), 60);
  }, [product, seed]);

  const latestGuess = guesses[guesses.length - 1] ?? null;

  // Angle de l'aiguille de proximité (-78° trop bas, 0° dans la zone verte ±5%, +78° trop haut)
  const needleAngle = useMemo(() => {
    if (!latestGuess) return -78;
    if (latestGuess.status === "win") return 0;
    const clamped = Math.max(-1, Math.min(1, latestGuess.diffPct / 0.8));
    return Math.round(clamped * 76);
  }, [latestGuess]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (finished) return;
    const parsed = Number(inputVal.replace(",", ".").replace(/[^0-9.]/g, ""));
    if (!parsed || parsed <= 0) return;

    const diffPct = (parsed - product.price) / product.price;
    const absPct = Math.abs(diffPct);
    const status: PriceGuess["status"] =
      absPct <= 0.05
        ? "win"
        : absPct <= 0.15
          ? "hot"
          : absPct <= 0.35
            ? "warm"
            : "cold";

    const nextGuesses: PriceGuess[] = [
      ...guesses,
      { value: parsed, diffPct, absPct, status },
    ];
    setGuesses(nextGuesses);
    setInputVal("");

    const isWin = status === "win";
    const isEnd = isWin || nextGuesses.length >= MAX_ATTEMPTS;

    if (isEnd) {
      setFinished(true);
      setWon(isWin);
      const durationMs = Date.now() - startedAtRef.current;
      const bestAbsPct = Math.min(...nextGuesses.map((g) => g.absPct));
      const scoreByTry = [1000, 900, 780, 660, 540, 440];
      const score = isWin
        ? (scoreByTry[nextGuesses.length - 1] ?? 440)
        : Math.max(0, Math.round((1 - Math.min(1, bestAbsPct)) * 320));

      if (isWin) {
        sfx.playCoin();
      } else {
        sfx.playError();
      }

      setPendingResult({
        gameId: JUSTE_PRIX_CONFIG.id,
        mode,
        seed,
        normalizedScore: score,
        won: isWin,
        durationMs,
        primaryMetric: isWin
          ? `${nextGuesses.length}/${MAX_ATTEMPTS} essais`
          : `Écart ${Math.round(bestAbsPct * 100)}%`,
        tieBreaker: isWin ? nextGuesses.length : MAX_ATTEMPTS + 1,
        sharePattern: nextGuesses
          .map((g) =>
            g.status === "win"
              ? "🟢"
              : g.diffPct < 0
                ? "⬆️"
                : "⬇️"
          )
          .join(""),
        answerRevealed: `${product.name} : ${formatEur(product.price)}`,
        rounds: [
          {
            label: product.name,
            score,
            won: isWin,
            metric: formatEur(product.price),
          },
        ],
        completedAt: new Date().toISOString(),
      });
    } else {
      sfx.playPop();
    }
  };

  return (
    <div className="relative mx-auto flex w-full max-w-xl flex-col gap-4 text-[#181A1F]">
      {/* Pluie de pièces stylisées en cas de victoire */}
      <AnimatePresence>
        {won ? (
          <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
            {Array.from({ length: 22 }).map((_, i) => (
              <motion.div
                key={i}
                initial={{
                  y: -40,
                  x: `${5 + ((i * 19) % 90)}vw`,
                  rotate: 0,
                  opacity: 1,
                }}
                animate={{
                  y: "105vh",
                  rotate: 540,
                  opacity: [1, 1, 0.2],
                }}
                transition={{
                  duration: 1.3 + (i % 4) * 0.25,
                  delay: (i % 5) * 0.08,
                  ease: "easeIn",
                }}
                className="absolute flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#9A6E04] bg-[#F4B925] font-mono text-sm font-bold text-[#5C3D00] shadow-sm"
              >
                €
              </motion.div>
            ))}
          </div>
        ) : null}
      </AnimatePresence>

      {/* Étiquette produit + Ticket de caisse rétro */}
      <div className="rounded-2xl border-2 border-[#181A1F] bg-white p-6 shadow-[0_6px_0_0_#181A1F]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#181A1F] bg-[#D92B2B] px-2.5 py-0.5 font-display text-xs font-bold text-white">
            <Tag size={12} />
            {product.category}
          </span>
          <div className="flex items-center gap-2">
            {playerName ? (
              <span className="rounded-lg bg-[#F1ECE1] px-2 py-0.5 text-xs font-semibold text-[#595E6B]">
                {playerName}
              </span>
            ) : null}
            <span className="font-mono text-xs font-bold text-[#595E6B]">
              ESSAI {Math.min(guesses.length + 1, MAX_ATTEMPTS)}/{MAX_ATTEMPTS}
            </span>
          </div>
        </div>

        <h2 className="mt-4 font-display text-2xl font-bold text-[#181A1F]">
          {product.name}
        </h2>
        <p className="mt-1 text-sm text-[#595E6B]">{product.detail}</p>

        {/* Jauge de proximité avec aiguille oscillante */}
        <div className="mt-5 flex flex-col items-center rounded-xl border border-dashed border-[#C7BFA9] bg-[#FAF7F0] px-4 py-4">
          <svg
            width="210"
            height="112"
            viewBox="0 0 210 112"
            aria-label="Jauge de proximité du prix"
          >
            {/* Arcs rouge / orange / vert central */}
            <path
              d="M 20 100 A 85 85 0 0 1 190 100"
              fill="none"
              stroke="#E5DFD0"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <path
              d="M 65 25 A 85 85 0 0 1 145 25"
              fill="none"
              stroke="#F59E0B"
              strokeWidth="14"
            />
            <path
              d="M 92 16 A 85 85 0 0 1 118 16"
              fill="none"
              stroke="#16803C"
              strokeWidth="15"
            />

            {/* Aiguille animée */}
            <motion.g
              style={{ originX: "105px", originY: "100px" }}
              animate={{ rotate: needleAngle }}
              transition={{ type: "spring", stiffness: 130, damping: 12 }}
            >
              <line
                x1="105"
                y1="100"
                x2="105"
                y2="24"
                stroke="#181A1F"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <circle cx="105" cy="100" r="7" fill="#D92B2B" stroke="#181A1F" strokeWidth="2.5" />
            </motion.g>
          </svg>
          <div className="flex w-48 justify-between font-mono text-[10px] font-bold text-[#6B6456]">
            <span>TROP BAS</span>
            <span className="text-[#16803C]">±5 %</span>
            <span>TROP HAUT</span>
          </div>
        </div>

        {/* Saisie prix en € */}
        <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <input
              ref={inputRef}
              type="text"
              inputMode="decimal"
              value={inputVal}
              disabled={finished}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="Prix en euros (ex: 149)..."
              className="w-full rounded-xl border-2 border-[#181A1F] bg-[#FAF7F0] py-3 pl-4 pr-10 font-mono text-lg font-bold text-[#181A1F] focus:bg-white focus:outline-none disabled:opacity-50"
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-lg font-bold text-[#595E6B]">
              €
            </span>
          </div>
          <button
            type="submit"
            disabled={finished}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#181A1F] bg-[#D92B2B] px-5 py-3 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#8F1818] active:translate-y-[2px] disabled:opacity-45"
          >
            <Send size={15} />
            <span>Valider</span>
          </button>
        </form>

        {pendingResult ? (
          <div className="mt-4">
            <GameContinueBar
              label={continueLabel ?? "Voir le score final"}
              summary={`Prix exact : ${formatEur(product.price)}`}
              subtext={
                pendingResult.won
                  ? `Juste prix trouvé en ${pendingResult.primaryMetric} (${pendingResult.normalizedScore}/1000)`
                  : `Pas cette fois — ${pendingResult.primaryMetric}`
              }
              tone="light"
              onContinue={() => onComplete(pendingResult)}
            />
          </div>
        ) : null}

        {/* Ticket de caisse des essais */}
        {guesses.length > 0 ? (
          <div className="mt-5 border-t-2 border-dashed border-[#D8D3C8] pt-4 font-mono text-xs">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#7A7162]">
              TICKET DE CAISSE
            </p>
            <div className="space-y-1.5">
              {guesses.map((g, idx) => (
                <div
                  key={idx}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 font-bold ${
                    g.status === "win"
                      ? "border-[#16803C] bg-[#DCFCE7] text-[#14532D]"
                      : g.status === "hot"
                        ? "border-[#F59E0B] bg-[#FEF3C7] text-[#92400E]"
                        : "border-[#E5DFD0] bg-[#FAF7F0] text-[#181A1F]"
                  }`}
                >
                  <span>
                    #{idx + 1} • {formatEur(g.value)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    {g.status === "win" ? (
                      <>
                        <Check size={14} />
                        JUSTE PRIX !
                      </>
                    ) : g.diffPct < 0 ? (
                      <>
                        <ArrowUp size={14} className="text-[#D92B2B]" />
                        C&apos;est plus ({g.status === "hot" ? "Brûlant" : g.status === "warm" ? "Proche" : "Loin"})
                      </>
                    ) : (
                      <>
                        <ArrowDown size={14} className="text-[#2558F5]" />
                        C&apos;est moins ({g.status === "hot" ? "Brûlant" : g.status === "warm" ? "Proche" : "Loin"})
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
