import type { GameModule } from "@/types/game";
import { SILHOUETTE_CONFIG } from "./config";
import { SilhouetteGame } from "./SilhouetteGame";

export const silhouetteGame: GameModule = {
  config: SILHOUETTE_CONFIG,
  Component: SilhouetteGame,
};
