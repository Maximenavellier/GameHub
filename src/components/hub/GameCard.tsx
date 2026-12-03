"use client";

import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Infinity as InfinityIcon,
  Lock,
  Play,
  Swords,
} from "lucide-react";
import { GAME_CATEGORIES, type GameModule } from "@/types/game";
import { GameIcon } from "./GameIcon";
import { TactileButton } from "@/components/ui/TactileButton";

interface GameCardProps {
  game: GameModule;
  doneToday: boolean;
  streak: number;
  featured?: boolean;
}

export function GameCard({
  game,
  doneToday,
  streak,
  featured = false,
}: GameCardProps) {
  const { config } = game;
  const isActive = config.status === "active";
  const categoryInfo = GAME_CATEGORIES[config.category];

  // Carte vedette (jeu actif en haut du Hub — hiérarchie asymétrique)
  if (featured && isActive) {
    return (
      <article className="relative overflow-hidden rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-[0_6px_0_0_var(--border-strong)] sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                <GameIcon icon={config.icon} size={14} />
                <span>{categoryInfo.label}</span>
              </span>

              {doneToday ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--state-success)] px-2.5 py-1 text-xs font-semibold text-white">
                  <CheckCircle2 size={13} />
                  <span>Fait aujourd&apos;hui</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_10%,var(--bg-surface))] px-2.5 py-1 text-xs font-semibold text-[var(--accent-primary)]">
                  <Calendar size={13} />
                  <span>Défi du jour prêt</span>
                </span>
              )}

              {streak > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--state-warning)]">
                  <Flame size={13} />
                  <span>{streak}j</span>
                </span>
              ) : null}
            </div>

            <h2 className="mt-4 font-serif text-3xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
              {config.title}
            </h2>
            <p className="mt-2 text-base text-[var(--ink-secondary)]">
              {config.description}
            </p>

            {config.variants && config.variants.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {config.variants.map((variant) => (
                  <Link
                    key={variant.id}
                    href={`/play/${config.id}?mode=daily&variant=${variant.id}`}
                    className="rounded-lg border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
                  >
                    {variant.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 sm:min-w-[230px]">
            <Link href={`/play/${config.id}?mode=daily`} className="w-full">
              <TactileButton size="lg" className="w-full">
                <Play size={17} />
                <span>
                  {doneToday ? "Revoir le Défi du Jour" : "Jouer le Défi du Jour"}
                </span>
              </TactileButton>
            </Link>

            <div className="grid grid-cols-2 gap-2">
              <Link
                href={`/play/${config.id}?mode=practice`}
                className="w-full"
              >
                <TactileButton
                  variant="secondary"
                  size="sm"
                  className="w-full"
                >
                  <InfinityIcon size={14} />
                  <span>Infini</span>
                </TactileButton>
              </Link>
              <Link href={`/play/${config.id}?mode=duel`} className="w-full">
                <TactileButton
                  variant="secondary"
                  size="sm"
                  className="w-full"
                >
                  <Swords size={14} />
                  <span>Duel</span>
                </TactileButton>
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  // Carte standard pour jeu actif (futurs jeux quand ils seront activés)
  if (isActive) {
    return (
      <article className="group flex flex-col justify-between rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-[0_4px_0_0_var(--border-strong)] transition-transform hover:-translate-y-0.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <span
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[var(--border-strong)] ${
                ["#FACC15", "#E5A93C", "#F4B925"].includes(
                  config.theme.accentLight.toUpperCase()
                )
                  ? "text-[#181A1F]"
                  : "text-white"
              }`}
              style={{ backgroundColor: config.theme.accentLight }}
            >
              <GameIcon icon={config.icon} size={19} />
            </span>

            {doneToday ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-[var(--state-success)] px-2 py-0.5 text-xs font-semibold text-white">
                <CheckCircle2 size={12} />
                Fait
              </span>
            ) : (
              <span className="font-mono text-xs text-[var(--ink-secondary)]">
                ~{config.estimatedMinutes} min
              </span>
            )}
          </div>

          <h3 className="mt-4 font-display text-lg font-bold text-[var(--ink-primary)]">
            {config.title}
          </h3>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            {config.tagline}
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-3.5">
          <Link href={`/play/${config.id}?mode=daily`} className="flex-1">
            <TactileButton size="sm" className="w-full">
              <Play size={14} />
              <span>Jouer</span>
            </TactileButton>
          </Link>
          <Link
            href={`/play/${config.id}?mode=duel`}
            aria-label={`Duel ${config.title}`}
          >
            <TactileButton variant="secondary" size="sm">
              <Swords size={14} />
            </TactileButton>
          </Link>
        </div>
      </article>
    );
  }

  // Carte "Bientôt disponible" (zéro bouton mort)
  return (
    <article className="flex flex-col justify-between rounded-2xl border-2 border-dashed border-[var(--border-soft)] bg-[var(--bg-surface)]/70 p-5">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
            <GameIcon icon={config.icon} size={19} />
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
            <Lock size={11} />
            Bientôt disponible
          </span>
        </div>

        <h3 className="mt-4 font-display text-lg font-bold text-[var(--ink-primary)]/80">
          {config.title}
        </h3>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          {config.tagline}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[var(--border-soft)] pt-3 text-xs text-[var(--ink-secondary)]">
        <span>{categoryInfo.shortLabel}</span>
        <span className="inline-flex items-center gap-1 font-mono">
          <Clock size={12} />
          {config.metaLabel ?? `~${config.estimatedMinutes} min`}
        </span>
      </div>
    </article>
  );
}
