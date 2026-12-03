import type { GameTheme } from "@/types/game";

/**
 * Thème Carnet de voyage / Passeport partagé par le Pack Géographie Bonus :
 * fond sable clair #F5EFE2, accents bleu marine #1A355B et terracotta #C8553D.
 */
export const PASSPORT_PACK_THEME: GameTheme = {
  id: "passport-notebook",
  displayFontVar: "--font-display",
  accentLight: "#1A355B",
  accentShadowLight: "#0E2038",
  accentDark: "#3B6CB7",
  accentShadowDark: "#1A355B",
  surfacePattern: "paper",
  customCanvas: "#F5EFE2",
  customSurface: "#FFFDF8",
  customSubtle: "#EAE1CE",
};
