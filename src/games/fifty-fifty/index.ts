import type { GameModule } from "@/types/game";
import { FIFTY_FIFTY_CONFIG } from "./config";
import { FiftyFiftyGame } from "./FiftyFiftyGame";

export const fiftyFiftyGame: GameModule = {
  config: FIFTY_FIFTY_CONFIG,
  Component: FiftyFiftyGame,
};
