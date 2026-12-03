import type { GameConfig } from "@/types/game";
import { CINEMA_PACK_THEME } from "@/games/cinema-shared/cinemaTheme";

export const PIXEL_POSTER_CONFIG: GameConfig = {
  id: "pixel-poster",
  title: "PixelPoster",
  tagline: "Reconnaissez l'affiche du film avant qu'elle ne devienne nette",
  description:
    "L'affiche se dépixelise bloc par bloc en 6 essais (32px jusqu'à net) avec des indices progressifs.",
  category: "cinema",
  status: "active",
  icon: "sparkles",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "6 paliers • Canvas",
  theme: CINEMA_PACK_THEME,
};
