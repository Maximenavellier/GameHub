import type { GameModule } from "@/types/game";
import { JUSTE_PRIX_CONFIG } from "./config";
import { JustePrixGame } from "./JustePrixGame";

export const justePrixGame: GameModule = {
  config: JUSTE_PRIX_CONFIG,
  Component: JustePrixGame,
};
