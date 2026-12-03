import type { GameConfig } from "@/types/game";
import { PASSPORT_PACK_THEME } from "@/games/geo-bonus-shared/passportTheme";

export const GLOBE_CHAUD_FROID_CONFIG: GameConfig = {
  id: "globe-chaud-froid",
  title: "Chaud / Froid",
  tagline: "Traquez le pays mystère grâce à la carte thermique",
  description:
    "Style Globle : essais illimités. Chaque pays proposé se colore du beige au rouge foncé selon sa proximité, jusqu'au vert.",
  category: "geographie",
  status: "active",
  icon: "globe",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "Carte thermique • Illimité",
  theme: PASSPORT_PACK_THEME,
};
