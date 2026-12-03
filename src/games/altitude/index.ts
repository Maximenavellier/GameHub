import type { GameModule } from "@/types/game";
import { ALTITUDE_CONFIG } from "./config";
import { AltitudeGame } from "./AltitudeGame";

export const altitudeGame: GameModule = {
  config: ALTITUDE_CONFIG,
  Component: AltitudeGame,
};
