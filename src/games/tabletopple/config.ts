import type { GameConfig } from "@/types/game";

export const TABLETOPPLE_CONFIG: GameConfig = {
  id: "tabletopple",
  title: "Tabletopple",
  tagline: "Empilez des blocs en porte-à-faux sans tout faire basculer",
  description:
    "3 manches de physique 2D réaliste (bois ×1, cuivre ×4, fonte ×36). Maximisez le dépassement au-delà du bord de table.",
  category: "physique",
  status: "active",
  icon: "layers",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "3 manches • Physique 2D",
  theme: {
    id: "architect-wood",
    displayFontVar: "--font-display",
    accentLight: "#B45309",
    accentShadowLight: "#78350F",
    accentDark: "#D97706",
    accentShadowDark: "#92400E",
    surfacePattern: "grid",
    customCanvas: "#F5F1E6",
    customSurface: "#FFFDF8",
    customSubtle: "#EAE3D2",
  },
};
