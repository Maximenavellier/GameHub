import type { GameConfig } from "@/types/game";

export const LA_RUCHE_CONFIG: GameConfig = {
  id: "la-ruche",
  title: "La Ruche",
  tagline: "Formez un maximum de mots avec 7 lettres en hexagone",
  description:
    "Style Spelling Bee en français : utilisez toujours la lettre centrale, décrochez le bonus Pangramme et visez le rang Génie (chrono 3 min en Duel).",
  category: "culture",
  status: "active",
  icon: "hexagon",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "7 lettres • Pangramme",
  theme: {
    id: "honey-geometric",
    displayFontVar: "--font-display",
    accentLight: "#D99B06",
    accentShadowLight: "#8F6200",
    accentDark: "#F4B925",
    accentShadowDark: "#9A6E04",
    surfacePattern: "dots",
    customCanvas: "#FBF8F0",
    customSurface: "#FFFFFF",
    customSubtle: "#F1EAD9",
  },
};
