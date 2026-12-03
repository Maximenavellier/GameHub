import type { GameTheme } from "@/types/game";

/**
 * Thème 35mm salle de cinéma moderne partagé par tout le Pack Cinéma :
 * fond anthracite profond #121318, accents or (#E0B04B) et rouge velours (#B82538).
 */
export const CINEMA_PACK_THEME: GameTheme = {
  id: "cinema-35mm",
  displayFontVar: "--font-cinema",
  accentLight: "#B82538",
  accentShadowLight: "#781320",
  accentDark: "#D4A338",
  accentShadowDark: "#8A6518",
  surfacePattern: "none",
  forceDark: true,
  customCanvas: "#121318",
  customSurface: "#191B22",
  customSubtle: "#222530",
};

export const CINEMA_GOLD = "#E0B04B";
export const CINEMA_VELVET = "#B82538";
