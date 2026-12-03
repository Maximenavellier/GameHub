import type { GameConfig } from "@/types/game";
import { CINEMA_PACK_THEME } from "@/games/cinema-shared/cinemaTheme";

export const CINE_FRAME_CONFIG: GameConfig = {
  id: "cine-frame",
  title: "CinéFrame",
  tagline: "Devinez le film en 6 plans tirés de la pellicule",
  description:
    "Jusqu'à 6 scènes à débloquer une par une. Naviguez entre les plans sur la bande 35mm pour identifier le film.",
  category: "cinema",
  status: "active",
  icon: "film",
  estimatedMinutes: 3,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "6 scènes • Pellicule 35mm",
  theme: CINEMA_PACK_THEME,
};
