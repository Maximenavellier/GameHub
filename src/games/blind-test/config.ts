import type { GameConfig } from "@/types/game";

export const BLIND_TEST_CONFIG: GameConfig = {
  id: "blind-test",
  title: "Blind Test",
  tagline: "Reconnaissez le titre culte dès les premières secondes",
  description:
    "Style Heardle avec extraits audio iTunes : 6 essais progressifs de 1s jusqu'à 16s sur plus de 150 morceaux cultes.",
  category: "culture",
  status: "active",
  icon: "disc",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "150+ titres • 1s à 16s",
  theme: {
    id: "vinyl-turntable",
    displayFontVar: "--font-display",
    accentLight: "#E5A93C",
    accentShadowLight: "#9A6B12",
    accentDark: "#E5A93C",
    accentShadowDark: "#9A6B12",
    surfacePattern: "none",
    forceDark: true,
    customCanvas: "#161412",
    customSurface: "#211E1B",
    customSubtle: "#2D2924",
  },
};
