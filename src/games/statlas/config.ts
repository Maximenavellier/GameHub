import type { GameConfig } from "@/types/game";

export const STATLAS_CONFIG: GameConfig = {
  id: "statlas",
  title: "Statlas",
  tagline: "Devinez la statistique secrète extrudée sur le globe 3D",
  description:
    "Explorez le globe 3D interactif, survolez les pays en relief et identifiez la statistique mondiale cachée en 3 essais.",
  category: "geographie",
  status: "active",
  icon: "globe",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "Globe 3D • Rétro Arcade",
  theme: {
    id: "retro-statlas",
    displayFontVar: "--font-pixel",
    accentLight: "#22C55E",
    accentShadowLight: "#15803D",
    accentDark: "#22C55E",
    accentShadowDark: "#15803D",
    surfacePattern: "grid",
    forceDark: true,
    customCanvas: "#11131D",
    customSurface: "#191C2B",
    customSubtle: "#23283D",
  },
};
