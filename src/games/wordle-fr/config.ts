import type { GameConfig } from "@/types/game";

export const WORDLE_FR_CONFIG: GameConfig = {
  id: "wordle-fr",
  title: "Wordle FR",
  tagline: "Trouvez le mot caché en 6 essais",
  description:
    "Le classique jeu de déduction de lettres en français, décliné en 4 thèmes : Classique 5 lettres, Cinéma, Géographie et Culture Pop.",
  category: "culture",
  status: "active",
  icon: "grid",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  defaultVariant: "classique",
  metaLabel: "4 thèmes • 5 à 8 lettres",
  variants: [
    {
      id: "classique",
      label: "Classique",
      description: "5 lettres • Dictionnaire FR",
    },
    {
      id: "cinema",
      label: "Cinéma",
      description: "5 à 8 lettres • Films & 7e art",
    },
    {
      id: "geographie",
      label: "Géographie",
      description: "5 à 8 lettres • Pays & capitales",
    },
    {
      id: "culture-pop",
      label: "Culture Pop",
      description: "5 à 8 lettres • Jeux, séries & musique",
    },
  ],
  theme: {
    id: "editorial-wordle",
    displayFontVar: "--font-serif",
    accentLight: "#2558F5",
    accentShadowLight: "#1638A8",
    accentDark: "#4C7BFF",
    accentShadowDark: "#1E40AF",
    surfacePattern: "dots",
  },
};
