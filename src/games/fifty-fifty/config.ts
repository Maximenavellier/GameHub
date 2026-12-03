import type { GameConfig } from "@/types/game";

export const FIFTY_FIFTY_CONFIG: GameConfig = {
  id: "fifty-fifty",
  title: "50/50",
  tagline: "Coupez chaque forme géométrique en deux parts exactement égales",
  description:
    "Style Bauhaus minimaliste : 5 polygones asymétriques à trancher d'un seul trait droit pour viser 50,0 % / 50,0 %.",
  category: "physique",
  status: "active",
  icon: "scissors",
  estimatedMinutes: 2,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "5 découpes • Bauhaus",
  theme: {
    id: "bauhaus-minimal",
    displayFontVar: "--font-display",
    accentLight: "#E03C31",
    accentShadowLight: "#8F1D16",
    accentDark: "#EF4444",
    accentShadowDark: "#991B1B",
    surfacePattern: "none",
    customCanvas: "#FFFFFF",
    customSurface: "#FFFFFF",
    customSubtle: "#F3F3F1",
  },
};
