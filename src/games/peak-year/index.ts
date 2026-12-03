import type { GameModule } from "@/types/game";
import { PEAK_YEAR_CONFIG } from "./config";
import { PeakYearGame } from "./PeakYearGame";

export const peakYearGame: GameModule = {
  config: PEAK_YEAR_CONFIG,
  Component: PeakYearGame,
};
