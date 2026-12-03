import type { GameCategory, GameModule } from "@/types/game";
import { wordleFrGame } from "./wordle-fr";
import { connexionsGame } from "./connexions";
import { wikiCaviardeGame } from "./wiki-caviarde";
import { wikiraceGame } from "./wikirace";
import { laRucheGame } from "./la-ruche";
import { speedquizGame } from "./speedquiz";
import { krillionGame } from "./krillion";
import { blindTestGame } from "./blind-test";
import { cineDeductionGame } from "./cine-deduction";
import { pixelPosterGame } from "./pixel-poster";
import { cineFrameGame } from "./cine-frame";
import { bordivideGame } from "./bordivide";
import { statlasGame } from "./statlas";
import { silhouetteGame } from "./silhouette";
import { globeChaudFroidGame } from "./globe-chaud-froid";
import { flagleGame } from "./flagle";
import { tabletoppleGame } from "./tabletopple";
import { altitudeGame } from "./altitude";
import { extraplotGame } from "./extraplot";
import { peakYearGame } from "./peak-year";
import { justePrixGame } from "./juste-prix";
import { fiftyFiftyGame } from "./fifty-fifty";
import { colorMatchGame } from "./colormatch";

/**
 * Registre central des 23 mini-jeux GameHub.
 * Tous les packs (Mots & Wikipédia, Culture G, Musique, Cinéma, Géographie, Physique & Intuition) sont actifs.
 */
export const GAME_REGISTRY: GameModule[] = [
  wordleFrGame,
  connexionsGame,
  wikiCaviardeGame,
  wikiraceGame,
  laRucheGame,
  speedquizGame,
  krillionGame,
  blindTestGame,
  cineDeductionGame,
  pixelPosterGame,
  cineFrameGame,
  bordivideGame,
  statlasGame,
  silhouetteGame,
  globeChaudFroidGame,
  flagleGame,
  tabletoppleGame,
  altitudeGame,
  extraplotGame,
  peakYearGame,
  justePrixGame,
  fiftyFiftyGame,
  colorMatchGame,
];

export function getGameById(gameId: string): GameModule | undefined {
  return GAME_REGISTRY.find((g) => g.config.id === gameId);
}

export function getActiveGames(): GameModule[] {
  return GAME_REGISTRY.filter((g) => g.config.status === "active");
}

export function getGamesByCategory(category: GameCategory | "all"): GameModule[] {
  if (category === "all") return GAME_REGISTRY;
  return GAME_REGISTRY.filter((g) => g.config.category === category);
}
