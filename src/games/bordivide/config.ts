import type { GameConfig } from "@/types/game";

export const BORDIVIDE_CONFIG: GameConfig = {
  id: "bordivide",
  title: "Bordivide",
  tagline: "Tracez la frontière disparue entre deux pays limitrophes",
  description:
    "5 paires de pays sans leur frontière commune. Dessinez le tracé à main levée et mesurez votre écart moyen en kilomètres.",
  category: "geographie",
  status: "active",
  icon: "compass",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "5 manches • Carte 2D",
  theme: {
    id: "modern-cartography",
    displayFontVar: "--font-serif",
    accentLight: "#1F6F54",
    accentShadowLight: "#124634",
    accentDark: "#34A37A",
    accentShadowDark: "#16543E",
    surfacePattern: "paper",
    customCanvas: "#F7F3E9",
    customSurface: "#FFFDF8",
    customSubtle: "#ECE6D8",
  },
};
