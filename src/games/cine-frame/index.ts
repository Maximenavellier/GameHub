import type { GameModule } from "@/types/game";
import { CINE_FRAME_CONFIG } from "./config";
import { CineFrameGame } from "./CineFrameGame";

export const cineFrameGame: GameModule = {
  config: CINE_FRAME_CONFIG,
  Component: CineFrameGame,
};
