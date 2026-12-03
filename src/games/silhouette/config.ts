import type { GameConfig } from "@/types/game";
import { PASSPORT_PACK_THEME } from "@/games/geo-bonus-shared/passportTheme";

export const SILHOUETTE_CONFIG: GameConfig = {
  id: "silhouette",
  title: "Silhouette",
  tagline: "Identifiez le pays mystère à partir de sa seule silhouette",
  description:
    "Style Worldle : 6 essais avec distance en km, boussole directionnelle animée et option rotation aléatoire.",
  category: "geographie",
  status: "active",
  icon: "compass",
  estimatedMinutes: 2,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "6 essais • Boussole",
  theme: PASSPORT_PACK_THEME,
};
