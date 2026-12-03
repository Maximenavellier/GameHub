import type { GameModule } from "@/types/game";
import { BLIND_TEST_CONFIG } from "./config";
import { BlindTestGame } from "./BlindTestGame";

export const blindTestGame: GameModule = {
  config: BLIND_TEST_CONFIG,
  Component: BlindTestGame,
};
