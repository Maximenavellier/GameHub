import type { GameConfig } from "@/types/game";

export const COLORMATCH_CONFIG: GameConfig = {
  id: "colormatch",
  title: "ColorMatch",
  tagline: "Reproduisez la teinte Pantone cible à l'œil nu",
  description:
    "Style Hexcodle : 5 nuances à recréer avec les curseurs Teinte, Saturation et Luminosité. Comparez vos cartes bord à bord.",
  category: "physique",
  status: "active",
  icon: "palette",
  estimatedMinutes: 2,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "5 nuances • Pantone HSL",
  theme: {
    id: "pantone-studio",
    displayFontVar: "--font-display",
    accentLight: "#181A1F",
    accentShadowLight: "#4B5563",
    accentDark: "#F4F2EC",
    accentShadowDark: "#6B7280",
    surfacePattern: "none",
    customCanvas: "#F7F7F5",
    customSurface: "#FFFFFF",
    customSubtle: "#ECECE8",
  },
};
