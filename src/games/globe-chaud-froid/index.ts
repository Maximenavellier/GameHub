import type { GameModule } from "@/types/game";
import { GLOBE_CHAUD_FROID_CONFIG } from "./config";
import { GlobeChaudFroidGame } from "./GlobeChaudFroidGame";

export const globeChaudFroidGame: GameModule = {
  config: GLOBE_CHAUD_FROID_CONFIG,
  Component: GlobeChaudFroidGame,
};
