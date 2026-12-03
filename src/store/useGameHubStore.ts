"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  DailyCompletion,
  DuelRecord,
  GameCategory,
  PlayerProfile,
  RoundCount,
} from "@/types/game";
import { diffDays, getTodayDateKey } from "@/lib/seed";

export type ThemeMode = "light" | "dark";

interface GameHubState {
  theme: ThemeMode;
  soundEnabled: boolean;
  preferredRounds: RoundCount;
  profiles: {
    p1: PlayerProfile;
    p2: PlayerProfile;
  };
  /** Clé : `${date}:${gameId}:${variantId || "default"}` */
  dailyCompletions: Record<string, DailyCompletion>;
  /** Historique des duels Pass & Play et Soirées (plus récent en premier) */
  duelHistory: DuelRecord[];
  /** Hydratation client */
  hasHydrated: boolean;

  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  toggleSound: () => void;
  setPreferredRounds: (rounds: RoundCount) => void;
  updateProfile: (
    playerId: "p1" | "p2",
    patch: Partial<Omit<PlayerProfile, "id">>
  ) => void;
  recordDailyCompletion: (completion: DailyCompletion) => void;
  recordDuel: (duel: Omit<DuelRecord, "id">) => void;
  resetDuelHistory: () => void;
  setHasHydrated: (value: boolean) => void;
}

const DEFAULT_PROFILES: { p1: PlayerProfile; p2: PlayerProfile } = {
  p1: {
    id: "p1",
    name: "Joueur 1",
    avatar: "sun",
    color: "#2558F5",
  },
  p2: {
    id: "p2",
    name: "Joueur 2",
    avatar: "moon",
    color: "#D94E2A",
  },
};

export function makeDailyKey(
  date: string,
  gameId: string,
  variantId?: string
): string {
  return `${date}:${gameId}:${variantId ?? "default"}`;
}

export const useGameHubStore = create<GameHubState>()(
  persist(
    (set) => ({
      theme: "light",
      soundEnabled: true,
      preferredRounds: 5,
      profiles: DEFAULT_PROFILES,
      dailyCompletions: {},
      duelHistory: [],
      hasHydrated: false,

      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((state) => ({
          theme: state.theme === "light" ? "dark" : "light",
        })),
      toggleSound: () =>
        set((state) => ({
          soundEnabled: !state.soundEnabled,
        })),
      setPreferredRounds: (preferredRounds) => set({ preferredRounds }),

      updateProfile: (playerId, patch) =>
        set((state) => ({
          profiles: {
            ...state.profiles,
            [playerId]: {
              ...state.profiles[playerId],
              ...patch,
            },
          },
        })),

      recordDailyCompletion: (completion) =>
        set((state) => {
          const key = makeDailyKey(
            completion.date,
            completion.gameId,
            completion.variantId
          );
          return {
            dailyCompletions: {
              ...state.dailyCompletions,
              [key]: completion,
            },
          };
        }),

      recordDuel: (duel) =>
        set((state) => ({
          duelHistory: [
            {
              ...duel,
              id: `duel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            },
            ...state.duelHistory,
          ].slice(0, 100),
        })),

      resetDuelHistory: () => set({ duelHistory: [] }),
      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: "gamehub-store-v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        theme: state.theme,
        soundEnabled: state.soundEnabled,
        preferredRounds: state.preferredRounds,
        profiles: state.profiles,
        dailyCompletions: state.dailyCompletions,
        duelHistory: state.duelHistory,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

/** Calcule une série de jours consécutifs à partir d'un ensemble de dates YYYY-MM-DD */
function computeStreakFromDates(
  dates: string[],
  today: string = getTodayDateKey()
): number {
  if (dates.length === 0) return 0;
  const uniqueSorted = Array.from(new Set(dates)).sort().reverse();
  const latest = uniqueSorted[0];
  const gapFromToday = diffDays(latest, today);
  if (gapFromToday > 1) return 0;

  let streak = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    const gap = diffDays(uniqueSorted[i], uniqueSorted[i - 1]);
    if (gap === 1) {
      streak += 1;
    } else if (gap > 1) {
      break;
    }
  }
  return streak;
}

export function selectGlobalStreak(
  dailyCompletions: Record<string, DailyCompletion>,
  today: string = getTodayDateKey()
): number {
  const dates = Object.values(dailyCompletions).map((c) => c.date);
  return computeStreakFromDates(dates, today);
}

export function selectGameStreak(
  dailyCompletions: Record<string, DailyCompletion>,
  gameId: string,
  today: string = getTodayDateKey()
): number {
  const dates = Object.values(dailyCompletions)
    .filter((c) => c.gameId === gameId)
    .map((c) => c.date);
  return computeStreakFromDates(dates, today);
}

export function selectIsGameDoneToday(
  dailyCompletions: Record<string, DailyCompletion>,
  gameId: string,
  today: string = getTodayDateKey()
): boolean {
  return Object.values(dailyCompletions).some(
    (c) => c.date === today && c.gameId === gameId
  );
}

export interface CoupleScoreboard {
  totalDuels: number;
  p1Wins: number;
  p2Wins: number;
  draws: number;
  byCategory: Record<GameCategory, { p1: number; p2: number; draws: number }>;
}

export function selectCoupleScoreboard(
  duelHistory: DuelRecord[]
): CoupleScoreboard {
  const byCategory: CoupleScoreboard["byCategory"] = {
    culture: { p1: 0, p2: 0, draws: 0 },
    cinema: { p1: 0, p2: 0, draws: 0 },
    geographie: { p1: 0, p2: 0, draws: 0 },
    physique: { p1: 0, p2: 0, draws: 0 },
  };

  let p1Wins = 0;
  let p2Wins = 0;
  let draws = 0;

  for (const duel of duelHistory) {
    const cat = byCategory[duel.category];
    if (duel.winner === "p1") {
      p1Wins += 1;
      if (cat) cat.p1 += 1;
    } else if (duel.winner === "p2") {
      p2Wins += 1;
      if (cat) cat.p2 += 1;
    } else {
      draws += 1;
      if (cat) cat.draws += 1;
    }
  }

  return {
    totalDuels: duelHistory.length,
    p1Wins,
    p2Wins,
    draws,
    byCategory,
  };
}
