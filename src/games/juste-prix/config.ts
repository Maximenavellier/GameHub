import type { GameConfig } from "@/types/game";

export const JUSTE_PRIX_CONFIG: GameConfig = {
  id: "juste-prix",
  title: "Le Juste Prix",
  tagline: "Estimez le prix réel en euros à moins de 5 % près",
  description:
    "Style Costcodle : 6 essais pour viser le juste prix d'un produit réel avec jauge de proximité et ticket de caisse rétro.",
  category: "physique",
  status: "active",
  icon: "tag",
  estimatedMinutes: 2,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "84 produits • ±5 %",
  theme: {
    id: "retro-receipt",
    displayFontVar: "--font-display",
    accentLight: "#D92B2B",
    accentShadowLight: "#8F1818",
    accentDark: "#EF4444",
    accentShadowDark: "#991B1B",
    surfacePattern: "paper",
    customCanvas: "#FAF7F0",
    customSurface: "#FFFFFF",
    customSubtle: "#F1ECE1",
  },
};
