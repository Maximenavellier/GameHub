import type { GameModule } from "@/types/game";
import { KRILLION_CONFIG } from "./config";
import { KrillionGame } from "./KrillionGame";

export const krillionGame: GameModule = {
  config: KRILLION_CONFIG,
  Component: KrillionGame,
};
