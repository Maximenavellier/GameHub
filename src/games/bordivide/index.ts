import type { GameModule } from "@/types/game";
import { BORDIVIDE_CONFIG } from "./config";
import { BordivideGame } from "./BordivideGame";

export const bordivideGame: GameModule = {
  config: BORDIVIDE_CONFIG,
  Component: BordivideGame,
};
