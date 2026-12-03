import type { ComponentType } from "react";

export type GameCategory =
  | "cinema"
  | "geographie"
  | "physique"
  | "culture";

export const GAME_CATEGORIES: Record<
  GameCategory,
  { label: string; shortLabel: string; description: string }
> = {
  culture: {
    label: "Culture G & Mots",
    shortLabel: "Mots & Culture",
    description: "Vocabulaire, culture générale et déduction.",
  },
  cinema: {
    label: "Cinéma",
    shortLabel: "Cinéma",
    description: "Frames, box-office, réalisateurs et répliques.",
  },
  geographie: {
    label: "Géographie",
    shortLabel: "Géographie",
    description: "Cartes, frontières, capitales et distances.",
  },
  physique: {
    label: "Physique & Estimation",
    shortLabel: "Physique & Data",
    description: "Ordres de grandeur, graphiques et intuitions.",
  },
};

export type GameMode = "daily" | "practice" | "duel";

export type RoundCount = 5 | 10;

export type GameStatus = "active" | "coming_soon";

export interface GameVariant {
  id: string;
  label: string;
  description?: string;
}

export interface GameTheme {
  /** Identifiant visuel pour styles dédiés */
  id: string;
  /** Police principale du titre du jeu (variable CSS) */
  displayFontVar:
    | "--font-display"
    | "--font-serif"
    | "--font-pixel"
    | "--font-cinema";
  /** Couleur d'accentuation principale du jeu en mode clair */
  accentLight: string;
  /** Couleur d'ombre dure associée en mode clair */
  accentShadowLight: string;
  /** Couleur d'accentuation en mode sombre */
  accentDark: string;
  /** Couleur d'ombre dure en mode sombre */
  accentShadowDark: string;
  /** Motif de fond subtil ('none' | 'dots' | 'grid' | 'paper') */
  surfacePattern: "none" | "dots" | "grid" | "paper";
  /** Force une ambiance sombre dédiée (ex: salle de cinéma 35mm) */
  forceDark?: boolean;
  /** Surcharges optionnelles de fond/surface */
  customCanvas?: string;
  customSurface?: string;
  customSubtle?: string;
}

export interface GameConfig {
  id: string;
  title: string;
  tagline: string;
  description: string;
  category: GameCategory;
  status: GameStatus;
  /** Icône Lucide (nom exact dans notre mapper d'icônes) */
  icon:
    | "grid"
    | "film"
    | "globe"
    | "compass"
    | "scale"
    | "bar-chart"
    | "sparkles"
    | "clapperboard"
    | "gamepad"
    | "layers"
    | "plane"
    | "trending-up"
    | "activity"
    | "blocks"
    | "file-search"
    | "flag"
    | "hexagon"
    | "disc"
    | "tag"
    | "scissors"
    | "palette";
  estimatedMinutes: number;
  supportsDaily: boolean;
  supportsDuel: boolean;
  /** Variantes jouables (ex: thèmes du Wordle) */
  variants?: GameVariant[];
  defaultVariant?: string;
  theme: GameTheme;
  /** Etiquette courte de mécanique (ex: "5 à 8 lettres") */
  metaLabel?: string;
}

export interface RoundDetail {
  label: string;
  score: number; // 0..1000
  won: boolean;
  metric?: string; // ex: "3/6 essais"
}

export interface GameResult {
  gameId: string;
  variantId?: string;
  mode: GameMode;
  seed: string;
  /** Score normalisé 0..1000 pour comparatifs et Playlists */
  normalizedScore: number;
  won: boolean;
  /** Durée de la manche en millisecondes */
  durationMs: number;
  /** Métrique brute lisible (ex: "3/6 essais", "142 km") */
  primaryMetric: string;
  /** Nombre d'essais ou valeur secondaire pour départager les égalités (plus bas = mieux si défini) */
  tieBreaker?: number;
  /** Résumé visuel partageable sans spoiler (ex: grille d'états "🟩🟨⬛") */
  sharePattern?: string;
  /** Réponse attendue (affichée uniquement sur l'écran de fin, jamais envoyée avant la fin en Duel) */
  answerRevealed?: string;
  /** Détail par manche si le jeu comporte plusieurs sous-manches */
  rounds?: RoundDetail[];
  /** Nombre total de manches jouées dans la partie (5 ou 10) */
  roundCount?: RoundCount;
  completedAt: string;
}

export interface GameProps {
  seed: string;
  mode: GameMode;
  variantId?: string;
  /** Nombre de manches sélectionné (5 ou 10) */
  roundCount?: RoundCount;
  /** Libellé du bouton de continuation (ex: "Manche suivante" en série) */
  continueLabel?: string;
  /** Permet au jeu d'informer le shell si le joueur change de variante en cours de route */
  onVariantChange?: (variantId: string) => void;
  /** Nom du joueur actif (utile en Pass & Play) */
  playerName?: string;
  /** Appelé dès que la manche est terminée */
  onComplete: (result: GameResult) => void;
}

export interface GameModule {
  config: GameConfig;
  Component?: ComponentType<GameProps>;
}

export type AvatarIconId =
  | "sun"
  | "moon"
  | "flame"
  | "compass"
  | "star"
  | "coffee"
  | "cat"
  | "bird"
  | "music"
  | "book"
  | "camera"
  | "rocket";

export interface PlayerProfile {
  id: "p1" | "p2";
  name: string;
  avatar: AvatarIconId;
  color: string;
}

export interface DuelRecord {
  id: string;
  gameId: string;
  variantId?: string;
  category: GameCategory;
  seed: string;
  playedAt: string;
  p1: {
    name: string;
    normalizedScore: number;
    durationMs: number;
    primaryMetric: string;
    won: boolean;
  };
  p2: {
    name: string;
    normalizedScore: number;
    durationMs: number;
    primaryMetric: string;
    won: boolean;
  };
  winner: "p1" | "p2" | "draw";
  /** True si issu d'une Soirée / Playlist */
  isPlaylist?: boolean;
}

export interface DailyCompletion {
  date: string; // YYYY-MM-DD
  gameId: string;
  variantId?: string;
  normalizedScore: number;
  won: boolean;
  primaryMetric: string;
  durationMs: number;
}
