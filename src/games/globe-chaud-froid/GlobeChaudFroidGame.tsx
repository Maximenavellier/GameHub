"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { Flag, Maximize2 } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { seededPick } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import {
  distanceKm,
  getGeoCountries,
  getWorldFeatures,
  type GeoCountry,
} from "@/games/geo-bonus-shared/countries";
import { CountryAutocomplete } from "@/games/geo-bonus-shared/CountryAutocomplete";
import { GLOBE_CHAUD_FROID_CONFIG } from "./config";

interface ThermalGuess {
  country: GeoCountry;
  km: number;
  color: string;
  isMatch: boolean;
}

const MAP_W = 760;
const MAP_H = 400;

/** Couleur thermique du beige (loin) au rouge foncé (très proche), vert si trouvé */
function thermalColor(km: number, isMatch: boolean): string {
  if (isMatch) return "#16803C";
  if (km < 900) return "#991B1B";
  if (km < 2200) return "#C83226";
  if (km < 4200) return "#E06D3B";
  if (km < 7000) return "#F0A868";
  if (km < 10500) return "#F3C98B";
  return "#EFE0C2";
}

export function GlobeChaudFroidGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const allCountries = useMemo(() => getGeoCountries(), []);
  const worldFeatures = useMemo(() => getWorldFeatures(), []);
  const target = useMemo(
    () => seededPick(allCountries, `globle:${seed}`),
    [allCountries, seed]
  );

  const [guesses, setGuesses] = useState<ThermalGuess[]>([]);
  const [camera, setCamera] = useState<{ scale: number; x: number; y: number }>({
    scale: 1,
    x: 0,
    y: 0,
  });
  const [finished, setFinished] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);

  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    setGuesses([]);
    setCamera({ scale: 1, x: 0, y: 0 });
    setFinished(false);
    setPendingResult(null);
    startedAtRef.current = Date.now();
  }, [target, seed]);

  const { projection, pathGen } = useMemo(() => {
    const proj = geoNaturalEarth1().fitExtent(
      [
        [14, 14],
        [MAP_W - 14, MAP_H - 14],
      ],
      worldFeatures
    );
    return { projection: proj, pathGen: geoPath(proj) };
  }, [worldFeatures]);

  const guessMap = useMemo(() => {
    const m = new Map<string, ThermalGuess>();
    for (const g of guesses) m.set(g.country.isoNumeric, g);
    return m;
  }, [guesses]);

  const guessedIsos = useMemo(() => new Set(guessMap.keys()), [guessMap]);

  const focusCountry = (country: GeoCountry, zoomLevel = 2.45) => {
    const projected = projection(country.centroid);
    if (!projected) return;
    const [px, py] = projected;
    // Centre la caméra sur le pays sélectionné
    const tx = MAP_W / 2 - px * zoomLevel;
    const ty = MAP_H / 2 - py * zoomLevel;
    setCamera({ scale: zoomLevel, x: tx, y: ty });
  };

  const finalize = (won: boolean, finalGuesses: ThermalGuess[]) => {
    setFinished(true);
    const count = finalGuesses.length;
    const durationMs = Date.now() - startedAtRef.current;
    const score = won
      ? Math.max(300, Math.min(1000, Math.round(1000 - Math.max(0, count - 3) * 65)))
      : 0;

    if (won) {
      sfx.playStamp();
    } else {
      sfx.playError();
    }

    setPendingResult({
      gameId: GLOBE_CHAUD_FROID_CONFIG.id,
      mode,
      seed,
      normalizedScore: score,
      won,
      durationMs,
      primaryMetric: won ? `${count} essais` : "Abandon",
      tieBreaker: won ? count : 999,
      sharePattern: finalGuesses
        .slice(-8)
        .map((g) => (g.isMatch ? "🟩" : g.km < 2200 ? "🟥" : g.km < 6000 ? "🟧" : "🟨"))
        .join(""),
      answerRevealed: target.name,
      rounds: [
        {
          label: "Chaud / Froid",
          score,
          won,
          metric: won ? `${count} essais` : "Abandon",
        },
      ],
      completedAt: new Date().toISOString(),
    });
  };

  const handleSelectCountry = (picked: GeoCountry) => {
    if (finished) return;
    const isMatch = picked.isoNumeric === target.isoNumeric;
    const km = isMatch ? 0 : distanceKm(picked.centroid, target.centroid);
    const color = thermalColor(km, isMatch);
    const nextGuesses = [...guesses, { country: picked, km, color, isMatch }];
    setGuesses(nextGuesses);
    focusCountry(picked, isMatch ? 2.8 : 2.35);

    if (isMatch) {
      finalize(true, nextGuesses);
    } else {
      sfx.playPop();
    }
  };

  const sortedClosest = useMemo(
    () => [...guesses].sort((a, b) => a.km - b.km),
    [guesses]
  );

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 text-[#1A355B]">
      {/* Barre passeport supérieure */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded border-2 border-[#1A355B] bg-[#FFFDF8] px-3 py-1 font-mono text-xs font-bold">
            ESSAIS : {guesses.length}
          </span>
          {playerName ? (
            <span className="rounded border border-[#C7BFA9] bg-[#EAE1CE] px-2.5 py-1 text-xs font-semibold">
              {playerName}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCamera({ scale: 1, x: 0, y: 0 })}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1A355B]/40 bg-[#FFFDF8] px-2.5 py-1 font-mono text-xs font-bold hover:border-[#1A355B]"
          >
            <Maximize2 size={12} />
            <span>Vue Monde</span>
          </button>

          {!finished ? (
            <button
              type="button"
              onClick={() => {
                focusCountry(target, 2.5);
                finalize(false, guesses);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#C7BFA9] bg-[#FFFDF8] px-2.5 py-1 font-mono text-xs font-semibold text-[#5C6B80] hover:border-[#C8553D] hover:text-[#C8553D]"
            >
              <Flag size={12} />
              <span>Abandonner</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Carte du monde interactive avec zoom caméra fluide */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#1A355B] bg-[#DCE7F2] shadow-[0_6px_0_0_#1A355B]">
        <svg
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          className="block h-auto w-full"
          aria-label="Carte du monde thermique"
        >
          <motion.g
            animate={{
              x: camera.x,
              y: camera.y,
              scale: camera.scale,
            }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
            style={{ transformOrigin: "0px 0px" }}
          >
            {worldFeatures.features.map((feat, idx) => {
              const iso = String(feat.id ?? "").padStart(3, "0");
              const guessed = guessMap.get(iso);
              const isRevealedTarget = finished && iso === target.isoNumeric;
              const fill = guessed
                ? guessed.color
                : isRevealedTarget
                  ? "#16803C"
                  : "#F5EFE2";

              return (
                <motion.path
                  key={`${iso}-${idx}`}
                  d={pathGen(feat) ?? ""}
                  initial={false}
                  animate={{ fill }}
                  transition={{ duration: 0.55 }}
                  stroke="#94A3B8"
                  strokeWidth={guessed || isRevealedTarget ? 1.1 : 0.55}
                />
              );
            })}
          </motion.g>
        </svg>

        {/* Légende thermique */}
        <div className="pointer-events-none absolute bottom-2.5 left-3 flex items-center gap-1.5 rounded-lg border border-[#1A355B]/30 bg-[#FFFDF8]/95 px-2.5 py-1 font-mono text-[10px] font-bold">
          <span>Froid</span>
          <span className="h-2.5 w-3 rounded-sm bg-[#EFE0C2]" />
          <span className="h-2.5 w-3 rounded-sm bg-[#F0A868]" />
          <span className="h-2.5 w-3 rounded-sm bg-[#E06D3B]" />
          <span className="h-2.5 w-3 rounded-sm bg-[#991B1B]" />
          <span>Brûlant</span>
        </div>
      </div>

      {/* Autocomplétion pays */}
      {pendingResult ? (
        <GameContinueBar
          label={continueLabel ?? "Voir le score final"}
          summary={`Pays mystère : ${target.name}`}
          subtext={
            pendingResult.won
              ? `Trouvé en ${pendingResult.primaryMetric} (${pendingResult.normalizedScore}/1000)`
              : "Pays localisé en vert sur la carte."
          }
          tone="light"
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}

      <CountryAutocomplete
        countries={allCountries}
        excludeIsos={guessedIsos}
        disabled={finished}
        placeholder="Proposez un pays pour réchauffer la piste..."
        onSelect={handleSelectCountry}
      />

      {/* Liste des pays proposés triés par proximité */}
      {sortedClosest.length > 0 ? (
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {sortedClosest.slice(0, 8).map((g) => (
            <button
              key={g.country.isoNumeric}
              type="button"
              onClick={() => focusCountry(g.country, 2.5)}
              className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-[#D6CCB8] bg-[#FFFDF8] px-3 py-2 text-left text-xs font-bold hover:border-[#1A355B]"
            >
              <span className="flex items-center gap-2">
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#1A355B]"
                  style={{ backgroundColor: g.color }}
                />
                <span className="font-display text-sm">{g.country.name}</span>
              </span>
              <span className="font-mono text-[#5C6B80]">
                {g.isMatch ? "TROUVÉ !" : `${g.km.toLocaleString("fr-FR")} km`}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
