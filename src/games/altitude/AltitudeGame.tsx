"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Clock, Gauge, Plane, Send } from "lucide-react";
import type { GameProps, RoundDetail } from "@/types/game";
import { seededShuffle } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import questionsData from "./questions.json";
import { ALTITUDE_CONFIG } from "./config";

interface AltitudeQuestion {
  id: number;
  question: string;
  answer: number;
  unit: string;
  category: string;
}

const ALL_QUESTIONS = questionsData as AltitudeQuestion[];
const ROUND_SECONDS = 30;

function evaluateEstimate(
  guess: number | null,
  answer: number
): {
  deltaFt: number;
  accuracyPct: number;
  verdict: "perfect" | "good" | "ok" | "stall";
} {
  if (guess === null || Number.isNaN(guess)) {
    return { deltaFt: -1500, accuracyPct: 0, verdict: "stall" };
  }

  // Distance relative robuste (gère les années, négatifs et grandes échelles)
  let relErr: number;
  if (answer >= 1800 && answer <= 2030 && Math.abs(guess - answer) < 200) {
    relErr = Math.abs(guess - answer) / 40;
  } else {
    const denom = Math.max(1, Math.abs(answer));
    relErr = Math.abs(guess - answer) / denom;
  }

  if (relErr <= 0.08) {
    return { deltaFt: 5000, accuracyPct: 100, verdict: "perfect" };
  }
  if (relErr <= 0.22) {
    return {
      deltaFt: Math.round(4200 - relErr * 3000),
      accuracyPct: Math.round(92 - relErr * 100),
      verdict: "good",
    };
  }
  if (relErr <= 0.55) {
    return {
      deltaFt: Math.round(2400 - relErr * 2000),
      accuracyPct: Math.round(68 - relErr * 65),
      verdict: "ok",
    };
  }
  if (relErr <= 1.2) {
    return { deltaFt: 400, accuracyPct: 20, verdict: "ok" };
  }
  // Estimation catastrophique : l'avion toussote et perd de l'altitude
  return { deltaFt: -1800, accuracyPct: 0, verdict: "stall" };
}

function formatNumberFr(n: number): string {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(n);
}

export function AltitudeGame({
  seed,
  mode,
  roundCount = 5,
  playerName,
  onComplete,
}: GameProps) {
  const totalRounds = roundCount;
  const maxAltitudeFt = totalRounds * 5000;
  const questions = useMemo(
    () => seededShuffle(ALL_QUESTIONS, `altitude:${seed}`).slice(0, totalRounds),
    [seed, totalRounds]
  );

  const [roundIdx, setRoundIdx] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [altitudeFt, setAltitudeFt] = useState(0);
  const [phase, setPhase] = useState<"answering" | "feedback">("answering");
  const [lastFeedback, setLastFeedback] = useState<{
    guess: number | null;
    deltaFt: number;
    accuracyPct: number;
    verdict: "perfect" | "good" | "ok" | "stall";
  } | null>(null);
  const [roundDetails, setRoundDetails] = useState<RoundDetail[]>([]);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    setRoundIdx(0);
    setInputVal("");
    setTimeLeft(ROUND_SECONDS);
    setAltitudeFt(0);
    setPhase("answering");
    setLastFeedback(null);
    setRoundDetails([]);
    startedAtRef.current = Date.now();
  }, [seed]);

  const currentQ = questions[roundIdx];

  const submitAnswer = useCallback(
    (timedOut = false) => {
      if (phase !== "answering" || !currentQ) return;
      const parsed =
        timedOut || inputVal.trim() === ""
          ? null
          : Number(inputVal.replace(",", ".").replace(/\s+/g, ""));
      const evalRes = evaluateEstimate(parsed, currentQ.answer);
      const nextAlt = Math.max(
        0,
        Math.min(maxAltitudeFt, altitudeFt + evalRes.deltaFt)
      );

      setAltitudeFt(nextAlt);
      setLastFeedback({
        guess: parsed,
        ...evalRes,
      });
      if (evalRes.verdict === "perfect" || evalRes.verdict === "good") {
        sfx.playBoost();
      } else if (evalRes.verdict === "ok") {
        sfx.playPop();
      } else {
        sfx.playError();
      }
      setRoundDetails((prev) => [
        ...prev,
        {
          label: `M${roundIdx + 1} · ${currentQ.category}`,
          score: Math.round((Math.max(0, evalRes.deltaFt) / 5000) * (1000 / totalRounds)),
          won: evalRes.verdict === "perfect" || evalRes.verdict === "good",
          metric: `${evalRes.deltaFt >= 0 ? "+" : ""}${evalRes.deltaFt} ft`,
        },
      ]);
      setPhase("feedback");
    },
    [phase, currentQ, inputVal, altitudeFt, roundIdx, maxAltitudeFt, totalRounds]
  );

  // Compte à rebours 30s
  useEffect(() => {
    if (phase !== "answering") return;
    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timer);
          submitAnswer(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, submitAnswer]);

  useEffect(() => {
    if (phase === "answering") {
      inputRef.current?.focus();
    }
  }, [phase, roundIdx]);

  const handleNext = () => {
    if (roundIdx + 1 < totalRounds) {
      setRoundIdx((i) => i + 1);
      setInputVal("");
      setTimeLeft(ROUND_SECONDS);
      setLastFeedback(null);
      setPhase("answering");
    } else {
      const normalizedScore = Math.min(
        1000,
        Math.round((altitudeFt / maxAltitudeFt) * 1000)
      );
      const durationMs = Date.now() - startedAtRef.current;

      onComplete({
        gameId: ALTITUDE_CONFIG.id,
        mode,
        seed,
        normalizedScore,
        won: normalizedScore >= 460,
        durationMs,
        primaryMetric: `${formatNumberFr(altitudeFt)} ft`,
        sharePattern: roundDetails
          .map((r) => (r.won ? "✈️" : r.score > 0 ? "☁️" : "💨"))
          .join(""),
        answerRevealed: `Altitude finale : ${formatNumberFr(altitudeFt)} ft`,
        rounds: roundDetails,
        roundCount: totalRounds,
        completedAt: new Date().toISOString(),
      });
    }
  };

  // Position verticale de l'avion dans le ciel (0% = piste, 84% = stratosphère)
  const altRatio = Math.min(1, altitudeFt / maxAltitudeFt);
  const planeBottomPct = 14 + altRatio * 70;
  const planePitch =
    phase === "feedback" && lastFeedback
      ? lastFeedback.verdict === "stall"
        ? 18
        : lastFeedback.verdict === "perfect"
          ? -24
          : -14
      : -4;
  const isStalling = phase === "feedback" && lastFeedback?.verdict === "stall";
  const isSoaring =
    phase === "feedback" &&
    (lastFeedback?.verdict === "perfect" || lastFeedback?.verdict === "good");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 text-[#F3F5FA]">
      {/* Instrumentation cockpit supérieure */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border-2 border-[#253657] bg-[#121B2E] p-3 font-mono">
        <div>
          <span className="block text-[10px] uppercase tracking-wider text-[#8AA0C8]">
            Altitude
          </span>
          <span className="flex items-center gap-1.5 text-lg font-bold text-[#FF8A2B] sm:text-xl">
            <Gauge size={16} />
            {formatNumberFr(altitudeFt)} ft
          </span>
        </div>

        <div className="text-center">
          <span className="block text-[10px] uppercase tracking-wider text-[#8AA0C8]">
            Manche
          </span>
          <span className="text-lg font-bold text-white sm:text-xl">
            {roundIdx + 1} / {totalRounds}
          </span>
          {playerName ? (
            <span className="block text-[10px] text-[#FF8A2B]">{playerName}</span>
          ) : null}
        </div>

        <div className="text-right">
          <span className="block text-[10px] uppercase tracking-wider text-[#8AA0C8]">
            Chrono
          </span>
          <span
            className={`inline-flex items-center gap-1 text-lg font-bold sm:text-xl ${
              timeLeft <= 7 && phase === "answering"
                ? "text-[#F87171]"
                : "text-white"
            }`}
          >
            <Clock size={15} />
            {String(timeLeft).padStart(2, "0")}s
          </span>
        </div>
      </div>

      {/* Scène aviation nocturne (ciel + étoiles + nuages + piste + avion animé) */}
      <div
        className="relative h-56 w-full overflow-hidden rounded-2xl border-2 border-[#253657] sm:h-64"
        style={{
          background:
            "linear-gradient(180deg, #070C18 0%, #0E1B36 55%, #1A2F54 88%, #101726 100%)",
        }}
      >
        {/* Étoiles stratosphériques scintillantes */}
        <div className="pointer-events-none absolute inset-0">
          {[
            [12, 14], [24, 22], [38, 10], [54, 18], [72, 12], [86, 24], [65, 30], [18, 34], [46, 26], [80, 38],
          ].map(([lx, ty], i) => (
            <motion.span
              key={i}
              animate={{ opacity: [0.25 + altRatio * 0.35, 0.9, 0.25 + altRatio * 0.35] }}
              transition={{ repeat: Infinity, duration: 2.1 + (i % 4) * 0.5, ease: "easeInOut" }}
              className="absolute h-1 w-1 rounded-full bg-white/80"
              style={{ left: `${lx}%`, top: `${ty}%` }}
            />
          ))}
        </div>

        {/* Horizon artificiel cockpit (assiette de vol) */}
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-lg border border-[#2E4268] bg-[#0B1222]/85 px-2.5 py-1 font-mono text-[10px]">
          <span
            className="inline-block h-0.5 w-5 bg-[#FF8A2B] transition-transform duration-300"
            style={{ transform: `rotate(${planePitch}deg)` }}
          />
          <span className="text-[#8AA0C8]">
            {isStalling ? "DÉCROCHAGE" : isSoaring ? "PLEINE POUSSÉE" : "VOL STABLE"}
          </span>
        </div>

        {/* Repères d'altitude sur la droite */}
        <div className="pointer-events-none absolute right-3 top-3 bottom-9 flex flex-col justify-between text-right font-mono text-[10px] text-[#7D93BD]">
          <span>{formatNumberFr(maxAltitudeFt)} ft</span>
          <span>{formatNumberFr(Math.round(maxAltitudeFt * 0.6))} ft</span>
          <span>{formatNumberFr(Math.round(maxAltitudeFt * 0.3))} ft</span>
          <span>PISTE</span>
        </div>

        {/* Nuages subtils à mi-altitude */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[18%] top-[44%] h-4 w-20 rounded-full bg-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[62%] top-[36%] h-5 w-28 rounded-full bg-white/10"
        />

        {/* Piste illuminée au sol */}
        <div className="absolute bottom-0 left-0 right-0 h-8 border-t-2 border-[#2E4268] bg-[#0D1322]">
          <div className="mx-4 flex h-full items-center justify-between">
            {Array.from({ length: 12 }).map((_, i) => (
              <span
                key={i}
                className="h-1 w-4 rounded-full bg-[#FF8A2B]/80"
              />
            ))}
          </div>
        </div>

        {/* Avion + traînée lumineuse ou fumée de décrochage */}
        <motion.div
          animate={{
            bottom: `${planeBottomPct}%`,
            rotate: planePitch,
            x: isStalling ? [0, -5, 5, -3, 0] : 0,
          }}
          transition={{
            bottom: { type: "spring", stiffness: 120, damping: 16 },
            rotate: { duration: 0.35 },
            x: isStalling ? { duration: 0.45 } : undefined,
          }}
          className="absolute left-[22%] flex items-center sm:left-[30%]"
        >
          {/* Traînée lumineuse lors d'une belle montée */}
          <AnimatePresence>
            {isSoaring ? (
              <motion.div
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: 110, opacity: 0.9 }}
                exit={{ opacity: 0 }}
                className="mr-1 h-1.5 rounded-full bg-gradient-to-l from-[#FF8A2B] to-transparent"
              />
            ) : null}
          </AnimatePresence>

          {/* Fumée si l'avion toussote */}
          <AnimatePresence>
            {isStalling ? (
              <div className="mr-1 flex items-center gap-1">
                {[0, 1, 2].map((s) => (
                  <motion.span
                    key={s}
                    initial={{ scale: 0.5, opacity: 0.9, y: 0 }}
                    animate={{ scale: 1.5, opacity: 0, y: -14 }}
                    transition={{ delay: s * 0.12, duration: 0.7 }}
                    className="h-3 w-3 rounded-full bg-[#9CA3AF]"
                  />
                ))}
              </div>
            ) : null}
          </AnimatePresence>

          <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#FF8A2B] bg-[#121B2E] text-white shadow-[0_0_16px_rgba(255,138,43,0.35)]">
            <Plane size={22} className="rotate-45 text-[#FF8A2B]" />
          </div>
        </motion.div>
      </div>

      {/* Carte Question & Saisie */}
      {currentQ ? (
        <div className="rounded-2xl border-2 border-[#253657] bg-[#121B2E] p-5 shadow-[0_6px_0_0_#070B14]">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md border border-[#FF8A2B]/50 bg-[#FF8A2B]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#FF8A2B]">
              {currentQ.category}
            </span>
            <span className="font-mono text-xs text-[#8AA0C8]">
              Unité : {currentQ.unit}
            </span>
          </div>

          <h2 className="mt-3 font-display text-lg font-bold text-white sm:text-xl">
            {currentQ.question}
          </h2>

          {phase === "answering" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitAnswer(false);
              }}
              className="mt-4 flex flex-col gap-2.5 sm:flex-row"
            >
              <div className="relative flex-1">
                <input
                  ref={inputRef}
                  type="text"
                  inputMode="decimal"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  placeholder={`Votre estimation en ${currentQ.unit}...`}
                  className="w-full rounded-xl border-2 border-[#2E4268] bg-[#0B1222] px-4 py-3 font-mono text-base font-bold text-white placeholder:text-[#65799E] focus:border-[#FF8A2B] focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-[#8AA0C8]">
                  {currentQ.unit}
                </span>
              </div>

              <button
                type="submit"
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#FF8A2B] bg-[#FF8A2B] px-5 py-3 font-display text-sm font-bold text-[#0A101E] shadow-[0_3px_0_0_#A84A06] active:translate-y-[2px]"
              >
                <Send size={15} />
                <span>Valider</span>
              </button>
            </form>
          ) : lastFeedback ? (
            <div className="mt-4">
              <GameContinueBar
                label={
                  roundIdx + 1 < totalRounds
                    ? "Manche suivante"
                    : "Voir le score final"
                }
                summary={`Réponse exacte : ${formatNumberFr(currentQ.answer)} ${currentQ.unit}`}
                subtext={`Votre réponse : ${
                  lastFeedback.guess === null
                    ? "Temps écoulé"
                    : `${formatNumberFr(lastFeedback.guess)} ${currentQ.unit}`
                } (${lastFeedback.deltaFt >= 0 ? "+" : ""}${formatNumberFr(lastFeedback.deltaFt)} ft)`}
                tone="dark"
                onContinue={handleNext}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
