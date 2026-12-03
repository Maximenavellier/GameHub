"use client";

import { useMemo, useState } from "react";
import { Flame, Grid2X2, Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { GAME_CATEGORIES, type GameCategory } from "@/types/game";
import { GAME_REGISTRY } from "@/games/registry";
import {
  selectGameStreak,
  selectGlobalStreak,
  selectIsGameDoneToday,
  useGameHubStore,
} from "@/store/useGameHubStore";
import { CoupleWidget } from "./CoupleWidget";
import { GameCard } from "./GameCard";

const CATEGORY_TABS: Array<{ id: GameCategory | "all"; label: string }> = [
  { id: "all", label: "Tous les jeux" },
  { id: "culture", label: GAME_CATEGORIES.culture.label },
  { id: "cinema", label: GAME_CATEGORIES.cinema.label },
  { id: "geographie", label: GAME_CATEGORIES.geographie.label },
  { id: "physique", label: GAME_CATEGORIES.physique.label },
];

function formatFrenchToday(): string {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

export function HubClient() {
  const [selectedCategory, setSelectedCategory] = useState<
    GameCategory | "all"
  >("all");

  const theme = useGameHubStore((s) => s.theme);
  const toggleTheme = useGameHubStore((s) => s.toggleTheme);
  const soundEnabled = useGameHubStore((s) => s.soundEnabled);
  const toggleSound = useGameHubStore((s) => s.toggleSound);
  const dailyCompletions = useGameHubStore((s) => s.dailyCompletions);
  const hasHydrated = useGameHubStore((s) => s.hasHydrated);

  const globalStreak = hasHydrated ? selectGlobalStreak(dailyCompletions) : 0;

  const filteredGames = useMemo(() => {
    if (selectedCategory === "all") return GAME_REGISTRY;
    return GAME_REGISTRY.filter((g) => g.config.category === selectedCategory);
  }, [selectedCategory]);

  const activeGames = filteredGames.filter((g) => g.config.status === "active");
  const upcomingGames = filteredGames.filter(
    (g) => g.config.status === "coming_soon"
  );

  const featuredGame = activeGames[0];
  const otherActiveGames = activeGames.slice(1);

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)]">
      {/* Header principal épuré */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-soft)] bg-[var(--bg-canvas)]/95">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-primary)] text-white shadow-[0_2px_0_0_var(--accent-primary-shadow)]">
              <Grid2X2 size={18} strokeWidth={2.4} />
            </span>
            <div>
              <span className="block font-display text-lg font-bold leading-none tracking-tight text-[var(--ink-primary)]">
                GameHub
              </span>
              <span className="mt-0.5 block text-xs capitalize text-[var(--ink-secondary)]">
                {formatFrenchToday()}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              title="Série de jours consécutifs sur les Défis du Jour"
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--border-soft)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs font-bold text-[var(--ink-primary)]"
            >
              <Flame
                size={15}
                className={
                  globalStreak > 0
                    ? "text-[var(--state-warning)]"
                    : "text-[var(--ink-secondary)]"
                }
              />
              <span>
                {globalStreak} jour{globalStreak > 1 ? "s" : ""}
              </span>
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
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
            >
              {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Passer en mode clair"
                  : "Passer en mode sombre"
              }
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Barre filtres catégories */}
        <nav
          aria-label="Filtrer par catégorie"
          className="flex flex-wrap items-center gap-2"
        >
          {CATEGORY_TABS.map((tab) => {
            const active = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategory(tab.id)}
                className={`cursor-pointer rounded-xl border-2 px-3.5 py-1.5 font-display text-sm font-semibold transition-colors ${
                  active
                    ? "border-[var(--border-strong)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                    : "border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Jeu vedette du jour (priorité Solo / Ensemble) */}
        {featuredGame ? (
          <section aria-label="Défi du jour à la une">
            <GameCard
              game={featuredGame}
              featured
              doneToday={
                hasHydrated
                  ? selectIsGameDoneToday(
                      dailyCompletions,
                      featuredGame.config.id
                    )
                  : false
              }
              streak={
                hasHydrated
                  ? selectGameStreak(dailyCompletions, featuredGame.config.id)
                  : 0
              }
            />
          </section>
        ) : null}

        {/* Autres jeux actifs (s'affichera automatiquement dès l'ajout des prochains packs) */}
        {otherActiveGames.length > 0 ? (
          <section aria-label="Autres jeux disponibles">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {otherActiveGames.map((game) => (
                <GameCard
                  key={game.config.id}
                  game={game}
                  doneToday={
                    hasHydrated
                      ? selectIsGameDoneToday(dailyCompletions, game.config.id)
                      : false
                  }
                  streak={
                    hasHydrated
                      ? selectGameStreak(dailyCompletions, game.config.id)
                      : 0
                  }
                />
              ))}
            </div>
          </section>
        ) : null}

        {/* Bandeau Couple & Mode Soirée (secondaire, propre, accessible en 1 clic) */}
        <CoupleWidget />

        {/* Catalogue des prochains packs (Bientôt disponible) */}
        {upcomingGames.length > 0 ? (
          <section aria-label="Prochains jeux prévus" className="pt-2">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                Prochains jeux au programme
              </h2>
              <span className="font-mono text-xs text-[var(--ink-secondary)]">
                {upcomingGames.length} en préparation
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {upcomingGames.map((game) => (
                <GameCard
                  key={game.config.id}
                  game={game}
                  doneToday={false}
                  streak={0}
                />
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
