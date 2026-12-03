import type { GameConfig } from "@/types/game";

export const SPEEDQUIZ_CONFIG: GameConfig = {
  id: "speedquiz",
  title: "SpeedQuiz",
  tagline: "Remplissez un maximum de cases avant la fin du chrono",
  description:
    "Style JetPunk : 16 grilles variées, validation instantanée au fil de la frappe et tolérance aux fautes de frappe.",
  category: "culture",
  status: "active",
  icon: "bar-chart",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "16 grilles • Chrono",
  theme: {
    id: "tv-quiz-board",
    displayFontVar: "--font-display",
    accentLight: "#1D4ED8",
    accentShadowLight: "#1E3A8A",
    accentDark: "#3B82F6",
    accentShadowDark: "#1D4ED8",
    surfacePattern: "none",
    customCanvas: "#F4F7FC",
    customSurface: "#FFFFFF",
    customSubtle: "#E8EEF8",
  },
};
