import type { GameModule } from "@/types/game";
import { STATLAS_CONFIG } from "./config";
import { StatlasGame } from "./StatlasGame";

export const statlasGame: GameModule = {
  config: STATLAS_CONFIG,
  Component: StatlasGame,
};
