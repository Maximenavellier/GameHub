import type { GameModule } from "@/types/game";
import { WIKI_CAVIARDE_CONFIG } from "./config";
import { WikiCaviardeGame } from "./WikiCaviardeGame";

export const wikiCaviardeGame: GameModule = {
  config: WIKI_CAVIARDE_CONFIG,
  Component: WikiCaviardeGame,
};
