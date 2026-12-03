import type { GameConfig } from "@/types/game";

export const WIKI_CAVIARDE_CONFIG: GameConfig = {
  id: "wiki-caviarde",
  title: "Wiki-Caviardé",
  tagline: "Déchiffrez un article Wikipédia censuré mot par mot",
  description:
    "Style Pédantix : 150 articles cultes de Wikipédia FR. Proposez des mots pour révéler le texte et retrouver le titre.",
  category: "culture",
  status: "active",
  icon: "file-search",
  estimatedMinutes: 4,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "150 articles • Wikipédia FR",
  theme: {
    id: "declassified-dossier",
    displayFontVar: "--font-serif",
    accentLight: "#B45309",
    accentShadowLight: "#78350F",
    accentDark: "#D97706",
    accentShadowDark: "#92400E",
    surfacePattern: "paper",
    customCanvas: "#F4EFE4",
    customSurface: "#FBF8F1",
    customSubtle: "#EAE3D3",
  },
};
