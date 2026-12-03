import type { GameConfig } from "@/types/game";

export const WIKIRACE_CONFIG: GameConfig = {
  id: "wikirace",
  title: "WikiRace",
  tagline: "Reliez deux articles Wikipédia en un minimum de clics",
  description:
    "Course encyclopédique en direct sur Wikipédia FR : naviguez uniquement par les liens internes de la page A jusqu'à la cible B.",
  category: "culture",
  status: "active",
  icon: "flag",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "Liens internes • Course",
  theme: {
    id: "modern-encyclopedia",
    displayFontVar: "--font-serif",
    accentLight: "#2563EB",
    accentShadowLight: "#1D4ED8",
    accentDark: "#3B82F6",
    accentShadowDark: "#1D4ED8",
    surfacePattern: "none",
    customCanvas: "#F4F6FA",
    customSurface: "#FFFFFF",
    customSubtle: "#E8EDF5",
  },
};
