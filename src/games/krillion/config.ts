import type { GameConfig } from "@/types/game";

export const KRILLION_CONFIG: GameConfig = {
  id: "krillion",
  title: "Krillion",
  tagline: "Déduction 16-bit sur 7 thèmes pour propulser votre bolide",
  description:
    "7 manches (Géo, Cinéma, Histoire, Sciences, Sport, Musique, Gastronomie) avec indices progressifs et piste pixel-art animée.",
  category: "culture",
  status: "active",
  icon: "gamepad",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "7 thèmes • Pixel 16-bit",
  theme: {
    id: "pixel-16bit",
    displayFontVar: "--font-pixel",
    accentLight: "#FACC15",
    accentShadowLight: "#A16207",
    accentDark: "#FACC15",
    accentShadowDark: "#A16207",
    surfacePattern: "dots",
    forceDark: true,
    customCanvas: "#121629",
    customSurface: "#1B213B",
    customSubtle: "#252D4F",
  },
};
