import type { GameConfig } from "@/types/game";

export const CONNEXIONS_CONFIG: GameConfig = {
  id: "connexions",
  title: "Connexions",
  tagline: "Regroupez 16 mots en 4 catégories secrètes",
  description:
    "Style NYT Connections en français : trouvez les 4 liens cachés en 4 erreurs maximum parmi 32 grilles inédites.",
  category: "culture",
  status: "active",
  icon: "blocks",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "16 mots • 4 erreurs max",
  theme: {
    id: "editorial-pastel",
    displayFontVar: "--font-serif",
    accentLight: "#2558F5",
    accentShadowLight: "#1638A8",
    accentDark: "#4C7BFF",
    accentShadowDark: "#1E40AF",
    surfacePattern: "none",
    customCanvas: "#FAF7F2",
    customSurface: "#FFFFFF",
    customSubtle: "#F2EDE3",
  },
};
