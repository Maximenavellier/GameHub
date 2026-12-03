import type { GameConfig } from "@/types/game";
import { PASSPORT_PACK_THEME } from "@/games/geo-bonus-shared/passportTheme";

export const FLAGLE_CONFIG: GameConfig = {
  id: "flagle",
  title: "Duel de Drapeaux",
  tagline: "Reconnaissez le drapeau caché derrière 6 tuiles",
  description:
    "Style Flagle : chaque erreur retourne une nouvelle tuile du drapeau et indique la distance et la direction.",
  category: "geographie",
  status: "active",
  icon: "flag",
  estimatedMinutes: 2,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "6 tuiles • Drapeaux",
  theme: PASSPORT_PACK_THEME,
};
