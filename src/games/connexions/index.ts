import type { GameModule } from "@/types/game";
import { CONNEXIONS_CONFIG } from "./config";
import { ConnexionsGame } from "./ConnexionsGame";

export const connexionsGame: GameModule = {
  config: CONNEXIONS_CONFIG,
  Component: ConnexionsGame,
};
