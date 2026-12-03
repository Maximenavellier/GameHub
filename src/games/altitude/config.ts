import type { GameConfig } from "@/types/game";

export const ALTITUDE_CONFIG: GameConfig = {
  id: "altitude",
  title: "Altitude",
  tagline: "7 estimations du monde réel pour faire grimper votre avion",
  description:
    "30 secondes par manche pour estimer une grandeur réelle. Plus vous êtes précis, plus votre appareil prend de l'altitude.",
  category: "physique",
  status: "active",
  icon: "plane",
  estimatedMinutes: 4,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "7 manches • 30s",
  theme: {
    id: "night-cockpit",
    displayFontVar: "--font-display",
    accentLight: "#FF8A2B",
    accentShadowLight: "#A84A06",
    accentDark: "#FF8A2B",
    accentShadowDark: "#A84A06",
    surfacePattern: "none",
    forceDark: true,
    customCanvas: "#0A101E",
    customSurface: "#121B2E",
    customSubtle: "#1A2640",
  },
};
