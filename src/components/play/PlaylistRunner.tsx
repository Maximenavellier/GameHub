"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Clock,
  Lock,
  Play,
  RotateCcw,
  Shuffle,
  Swords,
  Trophy,
  User,
  Users,
} from "lucide-react";
import type { GameResult, RoundDetail } from "@/types/game";
import { GAME_REGISTRY, getGameById } from "@/games/registry";
import { generateRandomSeed } from "@/lib/seed";
import { compareGameResults, formatDuration } from "@/lib/scoring";
import { useGameHubStore } from "@/store/useGameHubStore";
import { TactileButton } from "@/components/ui/TactileButton";
import { AvatarBadge } from "@/components/ui/AvatarBadge";
import { PassScreen } from "./PassScreen";

interface PlaylistItem {
  id: string;
  gameId: string;
  variantId?: string;
  label: string;
  seed: string;
}

type PlaylistPhase =
  | "setup"
  | "playing_p1"
  | "pass_screen"
  | "playing_p2"
  | "verdict";

/** Options disponibles pour composer une Soirée (les variantes actives + futurs jeux visibles) */
function buildAvailableChoices(): Array<{
  key: string;
  gameId: string;
  variantId?: string;
  label: string;
  available: boolean;
}> {
  const choices: Array<{
    key: string;
    gameId: string;
    variantId?: string;
    label: string;
    available: boolean;
  }> = [];

  for (const mod of GAME_REGISTRY) {
    if (mod.config.status === "active" && mod.config.variants?.length) {
      for (const v of mod.config.variants) {
        choices.push({
          key: `${mod.config.id}:${v.id}`,
          gameId: mod.config.id,
          variantId: v.id,
          label: `${mod.config.title} — ${v.label}`,
          available: true,
        });
      }
    } else {
      choices.push({
        key: mod.config.id,
        gameId: mod.config.id,
        label: mod.config.title,
        available: mod.config.status === "active",
      });
    }
  }
  return choices;
}

export function PlaylistRunner() {
  const profiles = useGameHubStore((s) => s.profiles);
  const recordDuel = useGameHubStore((s) => s.recordDuel);

  const choices = useMemo(() => buildAvailableChoices(), []);
  const activeChoices = useMemo(
    () => choices.filter((c) => c.available),
    [choices]
  );

  const [playMode, setPlayMode] = useState<"duel" | "solo">("duel");
  const [selectedKeys, setSelectedKeys] = useState<string[]>(() =>
    activeChoices.slice(0, 3).map((c) => c.key)
  );
  const [phase, setPhase] = useState<PlaylistPhase>("setup");
  const [rounds, setRounds] = useState<PlaylistItem[]>([]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [p1Results, setP1Results] = useState<GameResult[]>([]);
  const [p2Results, setP2Results] = useState<GameResult[]>([]);

  const toggleChoice = (key: string) => {
    setSelectedKeys((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      if (prev.length >= 5) return prev;
      return [...prev, key];
    });
  };

  const pickRandomPlaylist = (count: number) => {
    const shuffled = [...activeChoices].sort(() => Math.random() - 0.5);
    const out: string[] = [];
    for (let i = 0; i < count; i++) {
      out.push(shuffled[i % shuffled.length].key);
    }
    setSelectedKeys(out);
  };

  const startPlaylist = useCallback(() => {
    const items: PlaylistItem[] = selectedKeys.map((key, idx) => {
      const found = choices.find((c) => c.key === key) ?? activeChoices[0];
      return {
        id: `round-${idx}-${Date.now()}`,
        gameId: found.gameId,
        variantId: found.variantId,
        label: found.label,
        seed: generateRandomSeed(`s${idx + 1}`),
      };
    });
    setRounds(items);
    setRoundIdx(0);
    setP1Results([]);
    setP2Results([]);
    setPhase("playing_p1");
  }, [selectedKeys, choices, activeChoices]);

  const currentRound = rounds[roundIdx];
  const currentGame = currentRound ? getGameById(currentRound.gameId) : undefined;

  const handleCompleteP1 = useCallback(
    (res: GameResult) => {
      const nextP1 = [...p1Results, res];
      setP1Results(nextP1);

      if (playMode === "duel") {
        setPhase("pass_screen");
      } else if (roundIdx + 1 < rounds.length) {
        setRoundIdx((i) => i + 1);
      } else {
        setPhase("verdict");
      }
    },
    [p1Results, playMode, roundIdx, rounds.length]
  );

  const handleCompleteP2 = useCallback(
    (res: GameResult) => {
      const nextP2 = [...p2Results, res];
      setP2Results(nextP2);

      if (roundIdx + 1 < rounds.length) {
        setRoundIdx((i) => i + 1);
        setPhase("playing_p1");
      } else {
        // Enregistre la soirée dans l'historique des duels
        const totalP1 = p1Results.reduce((sum, r) => sum + r.normalizedScore, 0);
        const totalP2 = nextP2.reduce((sum, r) => sum + r.normalizedScore, 0);
        const durP1 = p1Results.reduce((sum, r) => sum + r.durationMs, 0);
        const durP2 = nextP2.reduce((sum, r) => sum + r.durationMs, 0);
        const winner = compareGameResults(
          { normalizedScore: totalP1, won: totalP1 >= totalP2, durationMs: durP1 },
          { normalizedScore: totalP2, won: totalP2 >= totalP1, durationMs: durP2 }
        );

        recordDuel({
          gameId: "soiree",
          category: "culture",
          seed: rounds.map((r) => r.seed).join(","),
          playedAt: new Date().toISOString(),
          p1: {
            name: profiles.p1.name,
            normalizedScore: totalP1,
            durationMs: durP1,
            primaryMetric: `${rounds.length} manches`,
            won: winner === "p1",
          },
          p2: {
            name: profiles.p2.name,
            normalizedScore: totalP2,
            durationMs: durP2,
            primaryMetric: `${rounds.length} manches`,
            won: winner === "p2",
          },
          winner,
          isPlaylist: true,
        });
        setPhase("verdict");
      }
    },
    [p2Results, roundIdx, rounds, p1Results, recordDuel, profiles.p1.name, profiles.p2.name]
  );

  const totalP1 = p1Results.reduce((s, r) => s + r.normalizedScore, 0);
  const totalP2 = p2Results.reduce((s, r) => s + r.normalizedScore, 0);
  const durP1 = p1Results.reduce((s, r) => s + r.durationMs, 0);
  const durP2 = p2Results.reduce((s, r) => s + r.durationMs, 0);

  const summaryRows: Array<{ label: string; p1?: RoundDetail; p2?: RoundDetail }> =
    rounds.map((item, idx) => ({
      label: item.label,
      p1: p1Results[idx]
        ? {
            label: item.label,
            score: p1Results[idx].normalizedScore,
            won: p1Results[idx].won,
            metric: p1Results[idx].primaryMetric,
          }
        : undefined,
      p2: p2Results[idx]
        ? {
            label: item.label,
            score: p2Results[idx].normalizedScore,
            won: p2Results[idx].won,
            metric: p2Results[idx].primaryMetric,
          }
        : undefined,
    }));

  const currentGameTheme = currentGame?.config.theme;
  const roundThemeStyle = useMemo(() => {
    if (!currentGameTheme) return undefined;
    const isDark = Boolean(currentGameTheme.forceDark);
    const hasLightCanvas = !isDark && Boolean(currentGameTheme.customCanvas);
    return {
      ...(hasLightCanvas
        ? {
            "--ink-primary": "#181A1F",
            "--ink-secondary": "#595E6B",
            "--border-soft": "#D8D3C8",
            "--border-strong": "#181A1F",
          }
        : {}),
      ...(currentGameTheme.customCanvas
        ? { "--bg-canvas": currentGameTheme.customCanvas }
        : {}),
      ...(currentGameTheme.customSurface
        ? { "--bg-surface": currentGameTheme.customSurface }
        : {}),
      ...(currentGameTheme.customSubtle
        ? { "--bg-subtle": currentGameTheme.customSubtle }
        : {}),
    } as React.CSSProperties;
  }, [currentGameTheme]);

  return (
    <div
      className={`flex min-h-dvh flex-col bg-[var(--bg-canvas)] ${
        (phase === "playing_p1" || phase === "playing_p2") &&
        currentGameTheme?.forceDark
          ? "dark"
          : ""
      }`}
      style={
        phase === "playing_p1" || phase === "playing_p2"
          ? roundThemeStyle
          : undefined
      }
    >
      {/* Header minimaliste */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-soft)] bg-[var(--bg-canvas)]/95">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              aria-label="Retour au Hub"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              <ArrowLeft size={17} />
            </Link>
            <h1 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Soirée Playlist
            </h1>
          </div>

          {phase !== "setup" && rounds.length > 0 ? (
            <span className="rounded-lg border border-[var(--border-soft)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--ink-primary)]">
              Manche {Math.min(roundIdx + 1, rounds.length)}/{rounds.length}
            </span>
          ) : null}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-6 sm:px-6">
        {phase === "setup" ? (
          <div className="w-full rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-[0_6px_0_0_var(--border-strong)] sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[var(--ink-primary)]">
                  Composez votre Soirée
                </h2>
                <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                  Enchaînez jusqu&apos;à 5 manches avec score cumulé final. Les
                  futurs jeux se débloqueront automatiquement ici.
                </p>
              </div>

              <div className="flex items-center gap-1 rounded-xl border-2 border-[var(--border-soft)] bg-[var(--bg-subtle)] p-1">
                <button
                  type="button"
                  onClick={() => setPlayMode("duel")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    playMode === "duel"
                      ? "bg-[var(--accent-primary)] text-white"
                      : "text-[var(--ink-secondary)]"
                  }`}
                >
                  <Users size={14} />
                  <span>Duel Pass &amp; Play</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPlayMode("solo")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    playMode === "solo"
                      ? "bg-[var(--accent-primary)] text-white"
                      : "text-[var(--ink-secondary)]"
                  }`}
                >
                  <User size={14} />
                  <span>Ensemble / Solo</span>
                </button>
              </div>
            </div>

            {/* Raccourcis aléatoires */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => pickRandomPlaylist(3)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
              >
                <Shuffle size={13} />
                <span>Aléatoire 3 manches</span>
              </button>
              <button
                type="button"
                onClick={() => pickRandomPlaylist(4)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
              >
                <Shuffle size={13} />
                <span>Aléatoire 4 manches</span>
              </button>
              <span className="ml-auto font-mono text-xs text-[var(--ink-secondary)]">
                {selectedKeys.length} sélectionnée{selectedKeys.length > 1 ? "s" : ""} (max 5)
              </span>
            </div>

            {/* Liste des manches sélectionnables */}
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {choices.map((choice) => {
                const isSelected = selectedKeys.includes(choice.key);
                return (
                  <button
                    key={choice.key}
                    type="button"
                    disabled={!choice.available}
                    onClick={() => toggleChoice(choice.key)}
                    className={`flex items-center justify-between rounded-xl border-2 px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                      !choice.available
                        ? "cursor-not-allowed border-[var(--border-soft)] bg-[var(--bg-subtle)]/60 text-[var(--ink-secondary)] opacity-65"
                        : isSelected
                          ? "cursor-pointer border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_8%,var(--bg-surface))] text-[var(--ink-primary)]"
                          : "cursor-pointer border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <span className="truncate">{choice.label}</span>
                    {!choice.available ? (
                      <span className="ml-2 inline-flex shrink-0 items-center gap-1 text-xs text-[var(--ink-secondary)]">
                        <Lock size={12} />
                        Bientôt
                      </span>
                    ) : isSelected ? (
                      <span className="ml-2 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--accent-primary)] text-white">
                        <Check size={13} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-6">
              <TactileButton
                size="lg"
                onClick={startPlaylist}
                disabled={selectedKeys.length === 0}
                className="w-full"
              >
                <Play size={17} />
                <span>
                  Lancer la Soirée ({selectedKeys.length} manche
                  {selectedKeys.length > 1 ? "s" : ""})
                </span>
              </TactileButton>
            </div>
          </div>
        ) : null}

        {phase === "playing_p1" && currentGame?.Component && currentRound ? (
          <div className="w-full">
            <currentGame.Component
              key={`pl-p1-${currentRound.id}`}
              seed={currentRound.seed}
              mode={playMode === "duel" ? "duel" : "practice"}
              variantId={currentRound.variantId}
              playerName={playMode === "duel" ? profiles.p1.name : undefined}
              onComplete={handleCompleteP1}
            />
          </div>
        ) : null}

        {phase === "pass_screen" && currentRound ? (
          <PassScreen
            finishedPlayer={profiles.p1}
            nextPlayer={profiles.p2}
            roundLabel={`Manche ${roundIdx + 1}/${rounds.length} • ${currentRound.label}`}
            onContinue={() => setPhase("playing_p2")}
          />
        ) : null}

        {phase === "playing_p2" && currentGame?.Component && currentRound ? (
          <div className="w-full">
            <currentGame.Component
              key={`pl-p2-${currentRound.id}`}
              seed={currentRound.seed}
              mode="duel"
              variantId={currentRound.variantId}
              playerName={profiles.p2.name}
              onComplete={handleCompleteP2}
            />
          </div>
        ) : null}

        {phase === "verdict" ? (
          <div className="w-full max-w-xl rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-[0_6px_0_0_var(--border-strong)] sm:p-8">
            <div className="text-center">
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--ink-secondary)]">
                <Swords size={13} />
                <span>Verdict de la Soirée</span>
              </div>

              {playMode === "duel" ? (
                <h2 className="font-display text-2xl font-bold text-[var(--ink-primary)]">
                  {totalP1 === totalP2
                    ? "Égalité parfaite sur la Soirée !"
                    : totalP1 > totalP2
                      ? `${profiles.p1.name} remporte la Soirée`
                      : `${profiles.p2.name} remporte la Soirée`}
                </h2>
              ) : (
                <h2 className="font-display text-2xl font-bold text-[var(--ink-primary)]">
                  Score cumulé : {totalP1} / {rounds.length * 1000}
                </h2>
              )}
            </div>

            {playMode === "duel" ? (
              <div className="mt-6 grid grid-cols-2 gap-3">
                {[
                  {
                    profile: profiles.p1,
                    score: totalP1,
                    dur: durP1,
                    isWin: totalP1 > totalP2,
                  },
                  {
                    profile: profiles.p2,
                    score: totalP2,
                    dur: durP2,
                    isWin: totalP2 > totalP1,
                  },
                ].map(({ profile, score, dur, isWin }) => (
                  <div
                    key={profile.id}
                    className={`rounded-xl border-2 p-4 ${
                      isWin
                        ? "border-[var(--state-success)] bg-[color-mix(in_srgb,var(--state-success)_8%,var(--bg-surface))]"
                        : "border-[var(--border-soft)] bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <AvatarBadge
                        avatar={profile.avatar}
                        color={profile.color}
                        size="sm"
                      />
                      <span className="truncate font-display font-bold text-[var(--ink-primary)]">
                        {profile.name}
                      </span>
                      {isWin ? (
                        <Trophy
                          size={14}
                          className="ml-auto shrink-0 text-[var(--state-success)]"
                        />
                      ) : null}
                    </div>
                    <p className="mt-3 font-mono text-2xl font-bold text-[var(--ink-primary)]">
                      {score}
                      <span className="text-xs font-normal text-[var(--ink-secondary)]">
                        /{rounds.length * 1000}
                      </span>
                    </p>
                    <p className="mt-1 flex items-center gap-1 font-mono text-xs text-[var(--ink-secondary)]">
                      <Clock size={12} />
                      {formatDuration(dur)}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Détail par manche */}
            <div className="mt-5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] p-4">
              <p className="mb-2.5 text-xs font-semibold text-[var(--ink-secondary)]">
                Manche par manche
              </p>
              <div className="space-y-2">
                {summaryRows.map((row, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="truncate font-medium text-[var(--ink-primary)]">
                      {i + 1}. {row.label}
                    </span>
                    <div className="flex shrink-0 items-center gap-3 font-mono text-xs">
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {row.p1 ? `${row.p1.score} pts` : "—"}
                      </span>
                      {playMode === "duel" ? (
                        <span className="text-[var(--ink-secondary)]">
                          vs {row.p2 ? `${row.p2.score} pts` : "—"}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <TactileButton onClick={startPlaylist} className="w-full">
                <RotateCcw size={15} />
                <span>Relancer la Soirée</span>
              </TactileButton>
              <Link href="/" className="w-full">
                <TactileButton variant="secondary" className="w-full">
                  Retour au Hub
                </TactileButton>
              </Link>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
