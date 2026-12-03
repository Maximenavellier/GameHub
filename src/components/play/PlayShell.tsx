"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Infinity as InfinityIcon,
  Moon,
  Sun,
  Swords,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  GameMode,
  GameModule,
  GameResult,
  PlayerProfile,
  RoundCount,
} from "@/types/game";
import {
  generateRandomSeed,
  getDailySeed,
  getTodayDateKey,
} from "@/lib/seed";
import { compareGameResults } from "@/lib/scoring";
import { decodeChallenge, type ChallengePayload } from "@/lib/challenge";
import { useGameHubStore } from "@/store/useGameHubStore";
import { PassScreen } from "./PassScreen";
import { ChallengeIntro } from "./ChallengeIntro";
import { ResultScreen } from "./ResultScreen";

const NATIVE_MULTI_ROUND_IDS = new Set([
  "altitude",
  "tabletopple",
  "extraplot",
  "peak-year",
  "bordivide",
  "krillion",
  "fifty-fifty",
  "colormatch",
]);

type PlayPhase =
  | "challenge_intro"
  | "playing_p1"
  | "pass_screen"
  | "playing_p2"
  | "result";

interface PlayShellProps {
  game: GameModule;
}

export function PlayShell({ game }: PlayShellProps) {
  const searchParams = useSearchParams();
  const { config, Component } = game;

  const theme = useGameHubStore((s) => s.theme);
  const toggleTheme = useGameHubStore((s) => s.toggleTheme);
  const soundEnabled = useGameHubStore((s) => s.soundEnabled);
  const toggleSound = useGameHubStore((s) => s.toggleSound);
  const preferredRounds = useGameHubStore((s) => s.preferredRounds);
  const setPreferredRounds = useGameHubStore((s) => s.setPreferredRounds);
  const profiles = useGameHubStore((s) => s.profiles);
  const recordDailyCompletion = useGameHubStore((s) => s.recordDailyCompletion);
  const recordDuel = useGameHubStore((s) => s.recordDuel);

  const incomingChallenge: ChallengePayload | null = useMemo(() => {
    const raw = searchParams.get("challenge");
    const decoded = decodeChallenge(raw);
    if (decoded && decoded.g === config.id) return decoded;
    return null;
  }, [searchParams, config.id]);

  const initialModeParam = searchParams.get("mode");
  const initialMode: GameMode =
    initialModeParam === "practice" || initialModeParam === "duel"
      ? initialModeParam
      : "daily";

  const initialVariantParam = searchParams.get("variant");
  const initialVariant =
    incomingChallenge?.var ??
    (initialVariantParam &&
    config.variants?.some((v) => v.id === initialVariantParam)
      ? initialVariantParam
      : config.defaultVariant);

  const initialRoundsParam = searchParams.get("rounds");
  useEffect(() => {
    if (!incomingChallenge && (initialRoundsParam === "5" || initialRoundsParam === "10")) {
      setPreferredRounds(Number(initialRoundsParam) as RoundCount);
    }
  }, [incomingChallenge, initialRoundsParam, setPreferredRounds]);

  const [mode, setMode] = useState<GameMode>(
    incomingChallenge ? "duel" : initialMode
  );
  const [variantId, setVariantId] = useState<string | undefined>(initialVariant);
  const [seed, setSeed] = useState<string>(() => {
    if (incomingChallenge) return incomingChallenge.s;
    if (initialMode === "daily") return getDailySeed(config.id, initialVariant);
    return generateRandomSeed(config.id.slice(0, 3));
  });
  const [phase, setPhase] = useState<PlayPhase>(
    incomingChallenge ? "challenge_intro" : "playing_p1"
  );
  const [activeChallenge, setActiveChallenge] =
    useState<ChallengePayload | null>(incomingChallenge);
  const [resultP1, setResultP1] = useState<GameResult | null>(null);
  const [resultP2, setResultP2] = useState<GameResult | null>(null);
  const [seriesIndex, setSeriesIndex] = useState(0);
  const [seriesResults, setSeriesResults] = useState<GameResult[]>([]);

  const roundCount: RoundCount = activeChallenge?.rc ?? preferredRounds;
  const isNativeMultiRound = NATIVE_MULTI_ROUND_IDS.has(config.id);

  // Sync si un lien challenge arrive après montage
  useEffect(() => {
    if (incomingChallenge) {
      setActiveChallenge(incomingChallenge);
      setMode("duel");
      setVariantId(incomingChallenge.var ?? config.defaultVariant);
      setSeed(incomingChallenge.s);
      setResultP1(null);
      setResultP2(null);
      setSeriesIndex(0);
      setSeriesResults([]);
      setPhase("challenge_intro");
    }
  }, [incomingChallenge, config.defaultVariant]);

  const variantLabel = config.variants?.find((v) => v.id === variantId)?.label;

  const switchMode = useCallback(
    (nextMode: GameMode) => {
      setActiveChallenge(null);
      setMode(nextMode);
      setResultP1(null);
      setResultP2(null);
      setSeriesIndex(0);
      setSeriesResults([]);
      setPhase("playing_p1");
      if (nextMode === "daily") {
        setSeed(getDailySeed(config.id, variantId));
      } else {
        setSeed(generateRandomSeed(config.id.slice(0, 3)));
      }
    },
    [config.id, variantId]
  );

  const handleVariantChange = useCallback(
    (nextVariant: string) => {
      setActiveChallenge(null);
      setVariantId(nextVariant);
      setResultP1(null);
      setResultP2(null);
      setSeriesIndex(0);
      setSeriesResults([]);
      setPhase("playing_p1");
      if (mode === "daily") {
        setSeed(getDailySeed(config.id, nextVariant));
      } else {
        setSeed(generateRandomSeed(config.id.slice(0, 3)));
      }
    },
    [config.id, mode]
  );

  const handleRoundCountChange = useCallback(
    (nextCount: RoundCount) => {
      if (activeChallenge) return;
      setPreferredRounds(nextCount);
      setResultP1(null);
      setResultP2(null);
      setSeriesIndex(0);
      setSeriesResults([]);
      setPhase("playing_p1");
    },
    [activeChallenge, setPreferredRounds]
  );

  const handleCompleteP1 = useCallback(
    (res: GameResult) => {
      setResultP1(res);

      // Si on répond à un défi URL : on compare directement contre le challenger
      if (activeChallenge) {
        const challengerRes: GameResult = {
          gameId: config.id,
          variantId: activeChallenge.var,
          mode: "duel",
          seed: activeChallenge.s,
          normalizedScore: activeChallenge.sc,
          won: activeChallenge.w,
          durationMs: activeChallenge.d,
          primaryMetric: activeChallenge.m,
          tieBreaker: activeChallenge.tb,
          sharePattern: activeChallenge.p,
          answerRevealed: res.answerRevealed,
          rounds: activeChallenge.r,
          roundCount: activeChallenge.rc,
          completedAt: new Date().toISOString(),
        };
        setResultP1(challengerRes);
        setResultP2(res);
        setPhase("result");
        return;
      }

      // Enregistrement Daily
      if (mode === "daily") {
        recordDailyCompletion({
          date: getTodayDateKey(),
          gameId: config.id,
          variantId: res.variantId,
          normalizedScore: res.normalizedScore,
          won: res.won,
          primaryMetric: res.primaryMetric,
          durationMs: res.durationMs,
        });
      }

      if (mode === "duel") {
        setPhase("pass_screen");
      } else {
        setPhase("result");
      }
    },
    [activeChallenge, config.id, mode, recordDailyCompletion]
  );

  const handleCompleteP2 = useCallback(
    (resP2: GameResult) => {
      setResultP2(resP2);
      if (resultP1) {
        const winner = compareGameResults(resultP1, resP2);
        recordDuel({
          gameId: config.id,
          variantId: resP2.variantId,
          category: config.category,
          seed,
          playedAt: new Date().toISOString(),
          p1: {
            name: profiles.p1.name,
            normalizedScore: resultP1.normalizedScore,
            durationMs: resultP1.durationMs,
            primaryMetric: resultP1.primaryMetric,
            won: resultP1.won,
          },
          p2: {
            name: profiles.p2.name,
            normalizedScore: resP2.normalizedScore,
            durationMs: resP2.durationMs,
            primaryMetric: resP2.primaryMetric,
            won: resP2.won,
          },
          winner,
        });
      }
      setPhase("result");
    },
    [resultP1, recordDuel, config.id, config.category, seed, profiles.p1.name, profiles.p2.name]
  );

  const handleSeriesRoundComplete = useCallback(
    (res: GameResult) => {
      const nextArr = [...seriesResults, res];
      if (nextArr.length < roundCount) {
        setSeriesResults(nextArr);
        setSeriesIndex(nextArr.length);
        return;
      }

      const normalizedScore = Math.round(
        nextArr.reduce((s, r) => s + r.normalizedScore, 0) / nextArr.length
      );
      const durationMs = nextArr.reduce((s, r) => s + r.durationMs, 0);
      const wins = nextArr.filter((r) => r.won).length;
      const won = wins >= Math.ceil(nextArr.length / 2);

      const aggregated: GameResult = {
        gameId: config.id,
        variantId: res.variantId ?? variantId,
        mode: phase === "playing_p2" ? "duel" : mode,
        seed,
        normalizedScore,
        won,
        durationMs,
        primaryMetric: `${wins}/${nextArr.length} manches`,
        roundCount,
        sharePattern: nextArr.map((r) => (r.won ? "🟩" : "🟥")).join(""),
        answerRevealed: `${wins}/${nextArr.length} manches réussies • ${normalizedScore}/1000`,
        rounds: nextArr.map((r, i) => ({
          label: r.answerRevealed
            ? `M${i + 1} · ${r.answerRevealed.slice(0, 28)}`
            : `Manche ${i + 1}`,
          score: r.normalizedScore,
          won: r.won,
          metric: r.primaryMetric,
        })),
        completedAt: new Date().toISOString(),
      };

      setSeriesResults([]);
      setSeriesIndex(0);

      if (phase === "playing_p2") {
        handleCompleteP2(aggregated);
      } else {
        handleCompleteP1(aggregated);
      }
    },
    [
      seriesResults,
      roundCount,
      config.id,
      variantId,
      phase,
      mode,
      seed,
      handleCompleteP1,
      handleCompleteP2,
    ]
  );

  const handleRematch = useCallback(() => {
    setActiveChallenge(null);
    setResultP1(null);
    setResultP2(null);
    setSeriesIndex(0);
    setSeriesResults([]);
    if (mode === "daily") {
      setMode("practice");
    }
    setSeed(generateRandomSeed(config.id.slice(0, 3)));
    setPhase("playing_p1");
  }, [config.id, mode]);

  const handlePassFromSolo = useCallback(() => {
    setSeriesIndex(0);
    setSeriesResults([]);
    setMode("duel");
    setPhase("pass_screen");
  }, []);

  // Style propre au jeu (GameConfig.theme)
  const patternClass =
    config.theme.surfacePattern === "dots"
      ? "pattern-dots"
      : config.theme.surfacePattern === "grid"
        ? "pattern-grid"
        : config.theme.surfacePattern === "paper"
          ? "pattern-paper"
          : "";

  const displayFontClass =
    config.theme.displayFontVar === "--font-serif"
      ? "font-serif"
      : config.theme.displayFontVar === "--font-pixel"
        ? "font-pixel"
        : config.theme.displayFontVar === "--font-cinema"
          ? "font-cinema tracking-wider text-2xl sm:text-3xl"
          : "font-display";

  const isForcedDark = Boolean(config.theme.forceDark);
  const hasFixedLightCanvas = !isForcedDark && Boolean(config.theme.customCanvas);
  const activeAccent =
    theme === "dark" || isForcedDark
      ? config.theme.accentDark
      : config.theme.accentLight;
  const isLightAccent = ["#FACC15", "#E5A93C", "#F4B925"].includes(
    activeAccent.toUpperCase()
  );
  const activeModeTextClass = isLightAccent ? "text-[#181A1F]" : "text-white";

  const challengerProfile: PlayerProfile | undefined = activeChallenge
    ? {
        id: "p1",
        name: activeChallenge.n,
        avatar: activeChallenge.a,
        color: activeChallenge.c,
      }
    : undefined;

  if (!Component) {
    return null;
  }

  return (
    <div
      className={`flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] ${patternClass} ${
        isForcedDark ? "dark" : ""
      }`}
      style={
        {
          "--accent-primary": activeAccent,
          "--accent-primary-shadow":
            theme === "dark" || isForcedDark
              ? config.theme.accentShadowDark
              : config.theme.accentShadowLight,
          ...(hasFixedLightCanvas
            ? {
                "--ink-primary": "#181A1F",
                "--ink-secondary": "#595E6B",
                "--border-soft": "#D8D3C8",
                "--border-strong": "#181A1F",
              }
            : {}),
          ...(config.theme.customCanvas
            ? { "--bg-canvas": config.theme.customCanvas }
            : {}),
          ...(config.theme.customSurface
            ? { "--bg-surface": config.theme.customSurface }
            : {}),
          ...(config.theme.customSubtle
            ? { "--bg-subtle": config.theme.customSubtle }
            : {}),
        } as React.CSSProperties
      }
    >
      {/* HUD minimaliste en haut (laisse >80% de l'écran au jeu) */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-soft)] bg-[var(--bg-canvas)]/95">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              aria-label="Retour au Hub"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
            >
              <ArrowLeft size={17} />
            </Link>
            <div className="min-w-0">
              <h1
                className={`truncate text-lg font-bold tracking-tight text-[var(--ink-primary)] sm:text-xl ${displayFontClass}`}
              >
                {config.title}
              </h1>
            </div>
          </div>

          {/* Switch rapide Daily / Infini / Duel */}
          <div
            className="flex items-center rounded-xl border-2 border-[var(--border-soft)] bg-[var(--bg-surface)] p-0.5"
            role="group"
            aria-label="Mode de jeu"
          >
            <button
              type="button"
              onClick={() => switchMode("daily")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                mode === "daily" && !activeChallenge
                  ? `bg-[var(--accent-primary)] ${activeModeTextClass}`
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Calendar size={13} />
              <span className="hidden sm:inline">Jour</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode("practice")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                mode === "practice" && !activeChallenge
                  ? `bg-[var(--accent-primary)] ${activeModeTextClass}`
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <InfinityIcon size={13} />
              <span className="hidden sm:inline">Infini</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode("duel")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                mode === "duel"
                  ? `bg-[var(--accent-primary)] ${activeModeTextClass}`
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Swords size={13} />
              <span className="hidden sm:inline">Duel</span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* Sélecteur 5 ou 10 manches */}
            <div
              className="flex items-center rounded-xl border-2 border-[var(--border-soft)] bg-[var(--bg-surface)] p-0.5"
              role="group"
              aria-label="Nombre de manches"
              title={
                activeChallenge
                  ? "Nombre de manches imposé par le défi"
                  : "Nombre de manches par partie"
              }
            >
              <span className="hidden px-1.5 text-[11px] font-semibold text-[var(--ink-secondary)] sm:inline">
                Manches
              </span>
              {([5, 10] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={Boolean(activeChallenge)}
                  onClick={() => handleRoundCountChange(n)}
                  className={`cursor-pointer rounded-lg px-2 py-1 font-mono text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    roundCount === n
                      ? `bg-[var(--accent-primary)] ${activeModeTextClass}`
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={
                soundEnabled
                  ? "Couper les effets sonores"
                  : "Activer les effets sonores"
              }
              title={soundEnabled ? "Sons activés" : "Sons coupés"}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>

            {!isForcedDark && !hasFixedLightCanvas ? (
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={
                  theme === "dark"
                    ? "Passer en mode clair"
                    : "Passer en mode sombre"
                }
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
              >
                {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {/* Zone de jeu principale (>80% du viewport) */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-3 py-4 sm:px-6 sm:py-6">
        {phase === "challenge_intro" && activeChallenge ? (
          <ChallengeIntro
            gameTitle={config.title}
            variantLabel={variantLabel}
            challenge={activeChallenge}
            onAccept={() => setPhase("playing_p1")}
            onDecline={() => switchMode("daily")}
          />
        ) : null}

        {(phase === "playing_p1" || phase === "playing_p2") && !isNativeMultiRound ? (
          <div className="mb-3 flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[var(--border-soft)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs">
            <span className="font-mono font-bold text-[var(--ink-primary)]">
              MANCHE {seriesIndex + 1}/{roundCount}
            </span>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {Array.from({ length: roundCount }).map((_, idx) => {
                const past = seriesResults[idx];
                const isCurrent = idx === seriesIndex;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 rounded-full border transition-all ${
                      past
                        ? past.won
                          ? "border-[#15803D] bg-[#22C55E]"
                          : "border-[#B91C1C] bg-[#EF4444]"
                        : isCurrent
                          ? "scale-125 border-[var(--border-strong)] bg-[var(--accent-primary)]"
                          : "border-[var(--border-soft)] bg-[var(--bg-subtle)]"
                    }`}
                  />
                );
              })}
            </div>
            <span className="font-mono font-semibold text-[var(--ink-secondary)]">
              {seriesResults.length > 0
                ? `Moy. ${Math.round(
                    seriesResults.reduce((s, r) => s + r.normalizedScore, 0) /
                      seriesResults.length
                  )}/1000`
                : `Série ${roundCount} manches`}
            </span>
          </div>
        ) : null}

        {phase === "playing_p1" ? (
          <Component
            key={
              isNativeMultiRound
                ? `p1-${seed}-${variantId ?? "default"}-${roundCount}`
                : `p1-${seed}-${variantId ?? "default"}-${roundCount}-r${seriesIndex}`
            }
            seed={isNativeMultiRound ? seed : `${seed}#r${seriesIndex}`}
            mode={mode}
            variantId={variantId}
            roundCount={roundCount}
            continueLabel={
              seriesIndex + 1 < roundCount
                ? "Manche suivante"
                : "Voir le score final"
            }
            onVariantChange={
              activeChallenge ? undefined : handleVariantChange
            }
            playerName={
              mode === "duel" && !activeChallenge ? profiles.p1.name : undefined
            }
            onComplete={
              isNativeMultiRound ? handleCompleteP1 : handleSeriesRoundComplete
            }
          />
        ) : null}

        {phase === "pass_screen" ? (
          <PassScreen
            finishedPlayer={profiles.p1}
            nextPlayer={profiles.p2}
            roundLabel={variantLabel}
            onContinue={() => setPhase("playing_p2")}
          />
        ) : null}

        {phase === "playing_p2" ? (
          <Component
            key={
              isNativeMultiRound
                ? `p2-${seed}-${variantId ?? "default"}-${roundCount}`
                : `p2-${seed}-${variantId ?? "default"}-${roundCount}-r${seriesIndex}`
            }
            seed={isNativeMultiRound ? seed : `${seed}#r${seriesIndex}`}
            mode="duel"
            variantId={variantId}
            roundCount={roundCount}
            continueLabel={
              seriesIndex + 1 < roundCount
                ? "Manche suivante"
                : "Voir le score final"
            }
            playerName={profiles.p2.name}
            onComplete={
              isNativeMultiRound ? handleCompleteP2 : handleSeriesRoundComplete
            }
          />
        ) : null}

        {phase === "result" && resultP1 ? (
          <ResultScreen
            gameTitle={config.title}
            variantLabel={variantLabel}
            resultP1={resultP1}
            resultP2={resultP2}
            player1={challengerProfile ?? profiles.p1}
            player2={
              activeChallenge
                ? profiles.p1
                : profiles.p2
            }
            onRematch={handleRematch}
            onPassToP2={!activeChallenge && !resultP2 ? handlePassFromSolo : undefined}
            isDaily={mode === "daily" && !activeChallenge}
          />
        ) : null}
      </main>
    </div>
  );
}
