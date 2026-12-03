import type { GameModule } from "@/types/game";
import { CINE_DEDUCTION_CONFIG } from "./config";
import { CineDeductionGame } from "./CineDeductionGame";

export const cineDeductionGame: GameModule = {
  config: CINE_DEDUCTION_CONFIG,
  Component: CineDeductionGame,
};
