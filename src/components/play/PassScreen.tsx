"use client";

import { motion } from "framer-motion";
import { ArrowRight, EyeOff } from "lucide-react";
import type { PlayerProfile } from "@/types/game";
import { AvatarBadge } from "@/components/ui/AvatarBadge";
import { TactileButton } from "@/components/ui/TactileButton";

interface PassScreenProps {
  finishedPlayer: PlayerProfile;
  nextPlayer: PlayerProfile;
  roundLabel?: string;
  onContinue: () => void;
}

export function PassScreen({
  finishedPlayer,
  nextPlayer,
  roundLabel,
  onContinue,
}: PassScreenProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2 }}
      className="mx-auto flex w-full max-w-md flex-col items-center rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center shadow-[0_6px_0_0_var(--border-strong)]"
    >
      <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-medium text-[var(--ink-secondary)]">
        <EyeOff size={14} />
        <span>Écran anti-spoil</span>
        {roundLabel ? <span>• {roundLabel}</span> : null}
      </div>

      <p className="text-sm text-[var(--ink-secondary)]">
        <strong className="font-semibold text-[var(--ink-primary)]">
          {finishedPlayer.name}
        </strong>{" "}
        a terminé sa manche. Son résultat reste masqué jusqu&apos;au verdict final.
      </p>

      <div className="my-7 flex flex-col items-center gap-3">
        <AvatarBadge
          avatar={nextPlayer.avatar}
          color={nextPlayer.color}
          size="lg"
        />
        <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
          Passe l&apos;écran à {nextPlayer.name}
        </h2>
        <p className="max-w-xs text-sm text-[var(--ink-secondary)]">
          Exactement la même manche et la même graine. À toi de jouer !
        </p>
      </div>

      <TactileButton size="lg" onClick={onContinue} className="w-full">
        <span>Je suis {nextPlayer.name}, c&apos;est parti</span>
        <ArrowRight size={18} />
      </TactileButton>
    </motion.div>
  );
}
