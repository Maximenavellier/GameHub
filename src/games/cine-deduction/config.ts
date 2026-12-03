import type { GameConfig } from "@/types/game";
import { CINEMA_PACK_THEME } from "@/games/cinema-shared/cinemaTheme";

export const CINE_DEDUCTION_CONFIG: GameConfig = {
  id: "cine-deduction",
  title: "Ciné-Déduction",
  tagline: "Trouvez le film mystère grâce aux indices comparatifs",
  description:
    "Proposez un film et comparez année, genres, réalisateur, durée, note et pays. Chaque essai affine la piste.",
  category: "cinema",
  status: "active",
  icon: "clapperboard",
  estimatedMinutes: 4,
  supportsDaily: true,
  supportsDuel: true,
  metaLabel: "8 essais • 6 critères",
  theme: CINEMA_PACK_THEME,
};
