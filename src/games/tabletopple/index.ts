import type { GameModule } from "@/types/game";
import { TABLETOPPLE_CONFIG } from "./config";
import { TabletoppleGame } from "./TabletoppleGame";

export const tabletoppleGame: GameModule = {
  config: TABLETOPPLE_CONFIG,
  Component: TabletoppleGame,
};
