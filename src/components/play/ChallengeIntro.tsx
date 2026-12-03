"use client";

import { motion } from "framer-motion";
import { Clock, Play, Swords, Trophy } from "lucide-react";
import type { ChallengePayload } from "@/lib/challenge";
import { formatDuration } from "@/lib/scoring";
import { AvatarBadge } from "@/components/ui/AvatarBadge";
import { TactileButton } from "@/components/ui/TactileButton";

interface ChallengeIntroProps {
  gameTitle: string;
  variantLabel?: string;
  challenge: ChallengePayload;
  onAccept: () => void;
  onDecline: () => void;
}

export function ChallengeIntro({
  gameTitle,
  variantLabel,
  challenge,
  onAccept,
  onDecline,
}: ChallengeIntroProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="mx-auto w-full max-w-md rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] p-7 shadow-[0_6px_0_0_var(--border-strong)]"
    >
      <div className="mb-5 flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)]">
        <Swords size={15} />
        <span>Défi à distance reçu</span>
      </div>

      <div className="flex items-center gap-4">
        <AvatarBadge
          avatar={challenge.a}
          color={challenge.c}
          size="lg"
        />
        <div className="min-w-0">
          <h2 className="truncate font-display text-xl font-bold text-[var(--ink-primary)]">
            {challenge.n} te défie
          </h2>
          <p className="text-sm text-[var(--ink-secondary)]">
            {gameTitle}
            {variantLabel ? ` — ${variantLabel}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] p-3 text-center">
        <div>
          <p className="text-xs text-[var(--ink-secondary)]">Score à battre</p>
          <p className="mt-0.5 flex items-center justify-center gap-1 font-mono text-lg font-bold text-[var(--ink-primary)]">
            <Trophy size={14} className="text-[var(--state-warning)]" />
            {challenge.sc}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--ink-secondary)]">Performance</p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--ink-primary)]">
            {challenge.m}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--ink-secondary)]">Temps</p>
          <p className="mt-0.5 flex items-center justify-center gap-1 font-mono text-sm font-semibold text-[var(--ink-primary)]">
            <Clock size={13} className="text-[var(--ink-secondary)]" />
            {formatDuration(challenge.d)}
          </p>
        </div>
      </div>

      <p className="mt-4 text-xs text-[var(--ink-secondary)]">
        Tu vas jouer exactement la même manche (graine{" "}
        <span className="font-mono text-[var(--ink-primary)]">{challenge.s}</span>
        ). Le comparatif s&apos;affichera dès que tu auras terminé.
      </p>

      <div className="mt-6 flex flex-col gap-2.5">
        <TactileButton size="lg" onClick={onAccept} className="w-full">
          <Play size={16} />
          <span>Relever le défi</span>
        </TactileButton>
        <TactileButton
          variant="ghost"
          size="sm"
          onClick={onDecline}
          className="w-full"
        >
          Jouer plutôt le Défi du Jour
        </TactileButton>
      </div>
    </motion.div>
  );
}
