import type { GameConfig } from "@/types/game";

export const EXTRAPLOT_CONFIG: GameConfig = {
  id: "extraplot",
  title: "Extraplot",
  tagline: "Dessinez à main levée l'allure d'une vraie courbe statistique",
  description:
    "3 courbes réelles à tracer directement sur le graphique. Comparez votre trait à la réalité et maximisez votre précision.",
  category: "physique",
  status: "active",
  icon: "activity",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "3 courbes • Data-Viz",
  theme: {
    id: "editorial-dataviz",
    displayFontVar: "--font-serif",
    accentLight: "#1D4ED8",
    accentShadowLight: "#1E3A8A",
    accentDark: "#3B82F6",
    accentShadowDark: "#1D4ED8",
    surfacePattern: "paper",
    customCanvas: "#F9F8F4",
    customSurface: "#FFFFFF",
    customSubtle: "#F0EEE7",
  },
};
