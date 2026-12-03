import type { GameModule } from "@/types/game";
import { FLAGLE_CONFIG } from "./config";
import { FlagleGame } from "./FlagleGame";

export const flagleGame: GameModule = {
  config: FLAGLE_CONFIG,
  Component: FlagleGame,
};
