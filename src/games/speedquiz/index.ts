import type { GameModule } from "@/types/game";
import { SPEEDQUIZ_CONFIG } from "./config";
import { SpeedQuizGame } from "./SpeedQuizGame";

export const speedquizGame: GameModule = {
  config: SPEEDQUIZ_CONFIG,
  Component: SpeedQuizGame,
};
