import type { GameModule } from "@/types/game";
import { WIKIRACE_CONFIG } from "./config";
import { WikiRaceGame } from "./WikiRaceGame";

export const wikiraceGame: GameModule = {
  config: WIKIRACE_CONFIG,
  Component: WikiRaceGame,
};
