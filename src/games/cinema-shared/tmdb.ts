import cultMoviesData from "./cultMovies.json";
import { seededPick } from "@/lib/seed";
import type { CinemaMovie } from "./types";

export const CULT_MOVIES: CinemaMovie[] = cultMoviesData as CinemaMovie[];

const TMDB_BASE = "https://api.themoviedb.org/3";

export function hasTmdbApiKey(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_TMDB_API_KEY?.trim());
}

function getTmdbKey(): string {
  return process.env.NEXT_PUBLIC_TMDB_API_KEY?.trim() ?? "";
}

export function normalizeQuery(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Sélectionne de façon déterministe un film culte pour une seed donnée */
export function pickMovieForSeed(seed: string, gameSalt: string): CinemaMovie {
  return seededPick(CULT_MOVIES, `${gameSalt}:${seed}`);
}

/** Recherche rapide locale sur les 60 films cultes (accents ignorés) */
export function searchLocalMovies(
  query: string,
  excludeIds: Set<string> = new Set()
): CinemaMovie[] {
  const norm = normalizeQuery(query);
  if (!norm) return [];

  return CULT_MOVIES.filter((movie) => {
    if (excludeIds.has(movie.id)) return false;
    const t = normalizeQuery(movie.title);
    const orig = movie.originalTitle ? normalizeQuery(movie.originalTitle) : "";
    const dir = normalizeQuery(movie.director);
    return t.includes(norm) || orig.includes(norm) || dir.includes(norm);
  }).slice(0, 8);
}

/** Cache mémoire par tmdbId pour éviter les appels répétés */
const mediaCache = new Map<
  number,
  { posterUrl?: string; backdropUrls: string[] }
>();

/**
 * Si NEXT_PUBLIC_TMDB_API_KEY est présent, enrichit le film avec
 * son vrai poster (via proxy local pour éviter le CORS canvas) et jusqu'à 6 backdrops.
 * Sinon, retourne immédiatement le film tel quel (fallback local 100% fonctionnel).
 */
export async function enrichMovieWithTmdbMedia(
  movie: CinemaMovie
): Promise<CinemaMovie> {
  const apiKey = getTmdbKey();
  if (!apiKey) return movie;

  const cached = mediaCache.get(movie.tmdbId);
  if (cached) {
    return {
      ...movie,
      posterUrl: cached.posterUrl,
      backdropUrls: cached.backdropUrls,
    };
  }

  try {
    const [detailRes, imagesRes] = await Promise.all([
      fetch(
        `${TMDB_BASE}/movie/${movie.tmdbId}?api_key=${encodeURIComponent(apiKey)}&language=fr-FR`
      ),
      fetch(
        `${TMDB_BASE}/movie/${movie.tmdbId}/images?api_key=${encodeURIComponent(apiKey)}&include_image_language=null,fr,en`
      ),
    ]);

    let posterPath: string | undefined;
    if (detailRes.ok) {
      const detail = (await detailRes.json()) as {
        poster_path?: string | null;
        backdrop_path?: string | null;
      };
      if (detail.poster_path) {
        posterPath = detail.poster_path;
      }
    }

    const backdropPaths: string[] = [];
    if (imagesRes.ok) {
      const imgs = (await imagesRes.json()) as {
        backdrops?: Array<{ file_path: string; iso_639_1: string | null }>;
        posters?: Array<{ file_path: string }>;
      };
      if (!posterPath && imgs.posters?.[0]?.file_path) {
        posterPath = imgs.posters[0].file_path;
      }
      // Privilégie les backdrops sans texte (iso_639_1 === null) pour ne pas spoiler le titre
      const noText = (imgs.backdrops ?? []).filter((b) => b.iso_639_1 === null);
      const pool = noText.length >= 6 ? noText : imgs.backdrops ?? [];
      for (const b of pool.slice(0, 6)) {
        backdropPaths.push(b.file_path);
      }
    }

    const posterUrl = posterPath
      ? `/api/tmdb/image?path=${encodeURIComponent(posterPath)}&size=w500`
      : undefined;
    const backdropUrls = backdropPaths.map(
      (p) => `/api/tmdb/image?path=${encodeURIComponent(p)}&size=w780`
    );

    mediaCache.set(movie.tmdbId, { posterUrl, backdropUrls });
    return { ...movie, posterUrl, backdropUrls };
  } catch {
    return movie;
  }
}
