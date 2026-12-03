import type { GameConfig } from "@/types/game";

export const PEAK_YEAR_CONFIG: GameConfig = {
  id: "peak-year",
  title: "Peak Year",
  tagline: "Trouvez l'année exacte du pic de recherche Google Trends",
  description:
    "5 phénomènes culturels, tech ou viraux. Placez le curseur sur la frise 2004–2025 et observez la vraie courbe se déployer.",
  category: "physique",
  status: "active",
  icon: "trending-up",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "5 manches • 2004–2025",
  theme: {
    id: "analytics-dashboard",
    displayFontVar: "--font-display",
    accentLight: "#2563EB",
    accentShadowLight: "#1D4ED8",
    accentDark: "#3B82F6",
    accentShadowDark: "#1D4ED8",
    surfacePattern: "none",
    customCanvas: "#F5F7FB",
    customSurface: "#FFFFFF",
    customSubtle: "#EBEEF6",
  },
};
