export type CinemaMotif =
  | "horizon"
  | "monolith"
  | "spiral"
  | "neon-rain"
  | "arch"
  | "eye"
  | "ship"
  | "stairs"
  | "spotlight"
  | "dune"
  | "city"
  | "mask";

export interface CinemaMovie {
  id: string;
  tmdbId: number;
  title: string;
  originalTitle?: string;
  year: number;
  genres: string[];
  director: string;
  runtime: number; // minutes
  rating: number; // /10
  country: string;
  clue: string; // indice court sans révéler le titre
  palette: [string, string, string]; // [fond, accent1, accent2]
  motif: CinemaMotif;
  /** Enrichis dynamiquement via TMDB si NEXT_PUBLIC_TMDB_API_KEY est défini */
  posterUrl?: string;
  backdropUrls?: string[];
  /** Descriptions d'ambiance pour les 6 scènes de secours si pas de clé TMDB */
  sceneHints: [string, string, string, string, string, string];
}
