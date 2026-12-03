import type { GameModule } from "@/types/game";
import { EXTRAPLOT_CONFIG } from "./config";
import { ExtraplotGame } from "./ExtraplotGame";

export const extraplotGame: GameModule = {
  config: EXTRAPLOT_CONFIG,
  Component: ExtraplotGame,
};
