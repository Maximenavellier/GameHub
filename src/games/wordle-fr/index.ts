import type { GameModule } from "@/types/game";
import { WORDLE_FR_CONFIG } from "./config";
import { WordleGame } from "./WordleGame";

export const wordleFrGame: GameModule = {
  config: WORDLE_FR_CONFIG,
  Component: WordleGame,
};
