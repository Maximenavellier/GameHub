import type { GameModule } from "@/types/game";
import { LA_RUCHE_CONFIG } from "./config";
import { LaRucheGame } from "./LaRucheGame";

export const laRucheGame: GameModule = {
  config: LA_RUCHE_CONFIG,
  Component: LaRucheGame,
};
