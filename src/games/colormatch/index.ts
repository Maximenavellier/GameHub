import type { GameModule } from "@/types/game";
import { COLORMATCH_CONFIG } from "./config";
import { ColorMatchGame } from "./ColorMatchGame";

export const colorMatchGame: GameModule = {
  config: COLORMATCH_CONFIG,
  Component: ColorMatchGame,
};
