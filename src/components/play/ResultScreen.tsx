"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Check,
  Clock,
  Copy,
  Home,
  Link2,
  RotateCcw,
  Swords,
  Trophy,
} from "lucide-react";
import type { GameResult, PlayerProfile } from "@/types/game";
import { compareGameResults, formatDuration } from "@/lib/scoring";
import { buildChallengeUrl } from "@/lib/challenge";
import { AvatarBadge } from "@/components/ui/AvatarBadge";
import { TactileButton } from "@/components/ui/TactileButton";

interface ResultScreenProps {
  gameTitle: string;
  variantLabel?: string;
  /** En mode solo / daily / practice : resultP1 est rempli, resultP2 est null */
  resultP1: GameResult;
  resultP2?: GameResult | null;
  player1: PlayerProfile;
  player2?: PlayerProfile;
  /** Appelé pour relancer une nouvelle partie (nouvelle seed en Practice/Duel) */
  onRematch?: () => void;
  /** Permet de transformer une partie Solo/Daily en Duel Pass & Play sur la même seed */
  onPassToP2?: () => void;
  isDaily?: boolean;
}

export function ResultScreen({
  gameTitle,
  variantLabel,
  resultP1,
  resultP2,
  player1,
  player2,
  onRematch,
  onPassToP2,
  isDaily = false,
}: ResultScreenProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPattern, setCopiedPattern] = useState(false);

  const isDuel = Boolean(resultP2 && player2);
  const winner =
    isDuel && resultP2 ? compareGameResults(resultP1, resultP2) : null;

  const handleCopyChallenge = async () => {
    if (typeof window === "undefined") return;
    const url = buildChallengeUrl(window.location.origin, resultP1, {
      name: player1.name,
      avatar: player1.avatar,
      color: player1.color,
    });
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      // Fallback silencieux
    }
  };

  const handleCopyPattern = async () => {
    if (!resultP1.sharePattern) return;
    const header = `GameHub — ${gameTitle}${variantLabel ? ` (${variantLabel})` : ""}`;
    const text = `${header}\n${resultP1.primaryMetric} • ${resultP1.normalizedScore}/1000\n\n${resultP1.sharePattern}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPattern(true);
      setTimeout(() => setCopiedPattern(false), 2200);
    } catch {
      // Fallback silencieux
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="mx-auto w-full max-w-xl rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-[0_6px_0_0_var(--border-strong)] sm:p-8"
    >
      {/* En-tête Verdict */}
      {isDuel && resultP2 && player2 ? (
        <div className="text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--ink-secondary)]">
            <Swords size={14} />
            <span>Verdict du Duel</span>
            {variantLabel ? <span>• {variantLabel}</span> : null}
            {resultP1.roundCount ? <span>• {resultP1.roundCount} manches</span> : null}
          </div>

          <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
            {winner === "draw"
              ? "Égalité parfaite !"
              : winner === "p1"
                ? `${player1.name} remporte la manche`
                : `${player2.name} remporte la manche`}
          </h2>

          {resultP1.answerRevealed ? (
            <p className="mt-2 text-sm text-[var(--ink-secondary)]">
              {(resultP1.rounds?.length ?? 1) > 1 ||
              resultP1.answerRevealed.includes(":")
                ? ""
                : "Réponse : "}
              <span className="font-mono font-bold tracking-wider text-[var(--ink-primary)]">
                {resultP1.answerRevealed}
              </span>
            </p>
          ) : null}

          {/* Comparatif J1 vs J2 */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              {
                key: "p1" as const,
                profile: player1,
                res: resultP1,
                isWinner: winner === "p1",
              },
              {
                key: "p2" as const,
                profile: player2,
                res: resultP2,
                isWinner: winner === "p2",
              },
            ].map(({ key, profile, res, isWinner }) => (
              <div
                key={key}
                className={`rounded-xl border-2 p-4 text-left transition-colors ${
                  isWinner
                    ? "border-[var(--state-success)] bg-[color-mix(in_srgb,var(--state-success)_8%,var(--bg-surface))]"
                    : "border-[var(--border-soft)] bg-[var(--bg-subtle)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <AvatarBadge
                      avatar={profile.avatar}
                      color={profile.color}
                      size="sm"
                    />
                    <span className="truncate font-display font-bold text-[var(--ink-primary)]">
                      {profile.name}
                    </span>
                  </div>
                  {isWinner ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--state-success)] px-2 py-0.5 text-xs font-semibold text-white">
                      <Trophy size={12} />
                      Gagnant
                    </span>
                  ) : null}
                </div>

                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-mono text-2xl font-bold text-[var(--ink-primary)]">
                    {res.normalizedScore}
                    <span className="text-xs font-normal text-[var(--ink-secondary)]">
                      /1000
                    </span>
                  </span>
                  <span className="font-mono text-xs font-semibold text-[var(--ink-secondary)]">
                    {res.primaryMetric}
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                  <Clock size={12} />
                  <span className="font-mono">{formatDuration(res.durationMs)}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Détail manche par manche si multi-manches */}
          {resultP1.rounds && resultP2.rounds && resultP1.rounds.length > 1 ? (
            <div className="mt-5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] p-4 text-left">
              <p className="mb-2.5 text-xs font-semibold text-[var(--ink-secondary)]">
                Détail manche par manche
              </p>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {resultP1.rounds.map((r1, idx) => {
                  const r2 = resultP2.rounds?.[idx];
                  return (
                    <div
                      key={`${r1.label}-${idx}`}
                      className="grid grid-cols-[1fr_auto_auto] items-center gap-3 text-sm"
                    >
                      <span className="truncate font-medium text-[var(--ink-primary)]">
                        {r1.label}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
                        {r1.score} pts
                      </span>
                      <span className="font-mono text-xs font-semibold text-[var(--ink-secondary)]">
                        {r2 ? `${r2.score} pts` : "—"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        /* Résultat Solo / Daily / Entraînement */
        <div className="text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--ink-secondary)]">
            <span>{isDaily ? "Défi du Jour" : "Entraînement"}</span>
            {variantLabel ? <span>• {variantLabel}</span> : null}
            {resultP1.roundCount ? <span>• {resultP1.roundCount} manches</span> : null}
          </div>

          <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
            {resultP1.won ? "Bravo, bien joué !" : "Dommage, c'est raté"}
          </h2>

          {resultP1.answerRevealed ? (
            <p className="mt-2 text-sm text-[var(--ink-secondary)]">
              {resultP1.gameId === "wordle-fr" &&
              (resultP1.rounds?.length ?? 1) <= 1
                ? "Le mot était "
                : resultP1.answerRevealed.includes(":") ||
                    (resultP1.rounds?.length ?? 1) > 1
                  ? ""
                  : "Réponse : "}
              <span className="rounded-md border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono font-bold tracking-wider text-[var(--ink-primary)]">
                {resultP1.answerRevealed}
              </span>
            </p>
          ) : null}

          <div className="mt-6 grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] p-3.5">
              <p className="text-xs text-[var(--ink-secondary)]">Score</p>
              <p className="mt-1 font-mono text-xl font-bold text-[var(--ink-primary)]">
                {resultP1.normalizedScore}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] p-3.5">
              <p className="text-xs text-[var(--ink-secondary)]">Résultat</p>
              <p className="mt-1 font-mono text-base font-bold text-[var(--ink-primary)]">
                {resultP1.primaryMetric}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] p-3.5">
              <p className="text-xs text-[var(--ink-secondary)]">Temps</p>
              <p className="mt-1 font-mono text-base font-bold text-[var(--ink-primary)]">
                {formatDuration(resultP1.durationMs)}
              </p>
            </div>
          </div>

          {resultP1.rounds && resultP1.rounds.length > 1 ? (
            <div className="mt-5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] p-4 text-left">
              <p className="mb-2.5 text-xs font-semibold text-[var(--ink-secondary)]">
                Détail manche par manche
              </p>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {resultP1.rounds.map((r, idx) => (
                  <div
                    key={`${r.label}-${idx}`}
                    className="grid grid-cols-[1fr_auto_auto] items-center gap-3 text-sm"
                  >
                    <span className="truncate font-medium text-[var(--ink-primary)]">
                      {r.label}
                    </span>
                    <span className="font-mono text-xs text-[var(--ink-secondary)]">
                      {r.metric ?? (r.won ? "OK" : "—")}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
                      {r.score} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Actions */}
      <div className="mt-6 flex flex-col gap-2.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {onRematch ? (
            <TactileButton onClick={onRematch} className="w-full">
              <RotateCcw size={16} />
              <span>{isDuel ? "Revanche" : isDaily ? "Rejouer en Infini" : "Nouvelle manche"}</span>
            </TactileButton>
          ) : null}

          {!isDuel ? (
            <TactileButton
              variant="secondary"
              onClick={handleCopyChallenge}
              className="w-full"
            >
              {copiedLink ? <Check size={16} /> : <Link2 size={16} />}
              <span>
                {copiedLink ? "Lien de défi copié !" : "Défier par lien"}
              </span>
            </TactileButton>
          ) : (
            <Link href="/" className="w-full">
              <TactileButton variant="secondary" className="w-full">
                <Home size={16} />
                <span>Retour au Hub</span>
              </TactileButton>
            </Link>
          )}
        </div>

        {!isDuel && onPassToP2 && player2 ? (
          <TactileButton
            variant="secondary"
            size="sm"
            onClick={onPassToP2}
            className="w-full"
          >
            <Swords size={15} />
            <span>Passer l&apos;écran à {player2.name} sur cette même manche</span>
          </TactileButton>
        ) : null}

        <div className="flex items-center justify-between pt-1">
          {resultP1.sharePattern ? (
            <TactileButton variant="ghost" size="sm" onClick={handleCopyPattern}>
              {copiedPattern ? <Check size={14} /> : <Copy size={14} />}
              <span>
                {(() => {
                  const isGridGame =
                    resultP1.gameId === "wordle-fr" ||
                    resultP1.gameId === "connexions" ||
                    resultP1.gameId === "flagle";
                  if (copiedPattern) {
                    return isGridGame ? "Grille copiée" : "Score copié";
                  }
                  return isGridGame ? "Copier la grille" : "Copier mon score";
                })()}
              </span>
            </TactileButton>
          ) : (
            <span />
          )}

          {!isDuel ? (
            <Link href="/">
              <TactileButton variant="ghost" size="sm">
                <Home size={14} />
                <span>Retour au Hub</span>
              </TactileButton>
            </Link>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}
