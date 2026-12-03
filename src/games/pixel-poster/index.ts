import type { GameModule } from "@/types/game";
import { PIXEL_POSTER_CONFIG } from "./config";
import { PixelPosterGame } from "./PixelPosterGame";

export const pixelPosterGame: GameModule = {
  config: PIXEL_POSTER_CONFIG,
  Component: PixelPosterGame,
};
