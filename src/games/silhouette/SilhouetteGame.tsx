"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { geoMercator, geoPath } from "d3-geo";
import { Compass, RotateCw } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { createPRNG, seededPick } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import {
  bearingDegrees,
  bearingToCardinalFr,
  distanceKm,
  getGeoCountries,
  proximityPercent,
  type GeoCountry,
} from "@/games/geo-bonus-shared/countries";
import { CountryAutocomplete } from "@/games/geo-bonus-shared/CountryAutocomplete";
import { SILHOUETTE_CONFIG } from "./config";

const MAX_ATTEMPTS = 6;

interface SilhouetteGuess {
  country: GeoCountry;
  km: number;
  bearing: number;
  cardinal: string;
  proximity: number;
  isMatch: boolean;
}

export function SilhouetteGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const allCountries = useMemo(() => getGeoCountries(), []);
  const target = useMemo(
    () => seededPick(allCountries, `silhouette:${seed}`),
    [allCountries, seed]
  );

  const randomAngle = useMemo(() => {
    const rng = createPRNG(`sil-rot:${seed}`);
    return Math.floor(rng() * 12) * 30;
  }, [seed]);

  const [rotateMode, setRotateMode] = useState(false);
  const [guesses, setGuesses] = useState<SilhouetteGuess[]>([]);
  const [finished, setFinished] = useState(false);
  const [won, setWon] = useState(false);
  const [pendingResult, setPendingResult] = useState<GameResult | null>(null);

  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    setGuesses([]);
    setFinished(false);
    setWon(false);
    setPendingResult(null);
    startedAtRef.current = Date.now();
  }, [target, seed]);

  // Chemin SVG exact de la silhouette du pays
  const svgPath = useMemo(() => {
    const proj = geoMercator().fitExtent(
      [
        [24, 24],
        [256, 216],
      ],
      target.feature
    );
    return geoPath(proj)(target.feature) ?? "";
  }, [target]);

  const guessedIsos = useMemo(
    () => new Set(guesses.map((g) => g.country.isoNumeric)),
    [guesses]
  );

  const latestGuess = guesses[guesses.length - 1] ?? null;

  const handleGuess = (picked: GeoCountry) => {
    if (finished) return;
    const isMatch = picked.isoNumeric === target.isoNumeric;
    const km = isMatch ? 0 : distanceKm(picked.centroid, target.centroid);
    const bearing = isMatch ? 0 : bearingDegrees(picked.centroid, target.centroid);
    const cardinal = isMatch ? "OK" : bearingToCardinalFr(bearing);
    const proximity = isMatch ? 100 : proximityPercent(km);

    const nextGuesses: SilhouetteGuess[] = [
      ...guesses,
      { country: picked, km, bearing, cardinal, proximity, isMatch },
    ];
    setGuesses(nextGuesses);

    if (isMatch || nextGuesses.length >= MAX_ATTEMPTS) {
      setFinished(true);
      setWon(isMatch);
      const durationMs = Date.now() - startedAtRef.current;
      const scoreByTry = [1000, 880, 760, 640, 520, 420];
      const bestProx = Math.max(...nextGuesses.map((g) => g.proximity));
      const score = isMatch
        ? (scoreByTry[nextGuesses.length - 1] ?? 420)
        : Math.round((bestProx / 100) * 280);

      if (isMatch) {
        sfx.playStamp();
      } else {
        sfx.playError();
      }

      setPendingResult({
        gameId: SILHOUETTE_CONFIG.id,
        mode,
        seed,
        normalizedScore: score,
        won: isMatch,
        durationMs,
        primaryMetric: isMatch
          ? `${nextGuesses.length}/${MAX_ATTEMPTS} essais`
          : `Proche à ${Math.min(...nextGuesses.map((g) => g.km))} km`,
        tieBreaker: isMatch ? nextGuesses.length : MAX_ATTEMPTS + 1,
        sharePattern: nextGuesses
          .map((g) =>
            g.isMatch ? "🟩" : g.proximity >= 75 ? "🟧" : "⬜"
          )
          .join(""),
        answerRevealed: target.name,
        rounds: [
          {
            label: "Silhouette",
            score,
            won: isMatch,
            metric: isMatch ? `${nextGuesses.length}/6` : "X/6",
          },
        ],
        completedAt: new Date().toISOString(),
      });
    } else {
      sfx.playPop();
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 text-[#1A355B]">
      {/* En-tête tampon passeport */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded border-2 border-[#1A355B] bg-[#FFFDF8] px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest">
            VISA • ESSAI {Math.min(guesses.length + 1, MAX_ATTEMPTS)}/
            {MAX_ATTEMPTS}
          </span>
          {playerName ? (
            <span className="rounded border border-[#C7BFA9] bg-[#EAE1CE] px-2.5 py-1 text-xs font-semibold">
              {playerName}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setRotateMode((r) => !r)}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-2 px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
            rotateMode
              ? "border-[#C8553D] bg-[#C8553D] text-white"
              : "border-[#1A355B]/40 bg-[#FFFDF8] text-[#1A355B] hover:border-[#1A355B]"
          }`}
        >
          <RotateCw size={13} />
          <span>{rotateMode ? "Rotation : Activée" : "Rotation : Désactivée"}</span>
        </button>
      </div>

      {/* Carte passeport avec silhouette + boussole animée + tampon TROUVÉ */}
      <div className="relative flex flex-col items-center justify-between gap-4 rounded-2xl border-2 border-[#1A355B] bg-[#FFFDF8] p-5 shadow-[0_6px_0_0_#1A355B] sm:flex-row sm:px-8">
        <div className="relative flex h-56 w-full max-w-[280px] items-center justify-center">
          <motion.svg
            viewBox="0 0 280 240"
            animate={{ rotate: rotateMode && !finished ? randomAngle : 0 }}
            transition={{ type: "spring", stiffness: 160, damping: 20 }}
            className="h-full w-full"
            aria-label="Silhouette du pays mystère"
          >
            <path
              d={svgPath}
              fill={won ? "#16803C" : "#1A355B"}
              stroke="#0E2038"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </motion.svg>

          {/* Tampon d'aéroport "TROUVÉ !" imprimé à la victoire */}
          <AnimatePresence>
            {won ? (
              <motion.div
                initial={{ scale: 2.2, opacity: 0, rotate: -18 }}
                animate={{ scale: 1, opacity: 1, rotate: -10 }}
                transition={{ type: "spring", stiffness: 320, damping: 18 }}
                className="pointer-events-none absolute rounded-xl border-4 border-[#16803C] bg-[#FFFDF8]/90 px-4 py-1.5 font-mono text-xl font-black tracking-widest text-[#16803C]"
              >
                TROUVÉ !
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Boussole directionnelle animée */}
        <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-[#C7BFA9] bg-[#F5EFE2] px-6 py-4">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#5C6B80]">
            BOUSSOLE
          </span>
          <div className="relative my-2 flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#1A355B] bg-[#FFFDF8]">
            <span className="absolute top-1 font-mono text-[9px] font-bold">N</span>
            <span className="absolute bottom-1 font-mono text-[9px] font-bold">S</span>
            <span className="absolute left-1.5 font-mono text-[9px] font-bold">O</span>
            <span className="absolute right-1.5 font-mono text-[9px] font-bold">E</span>

            <motion.div
              animate={{ rotate: latestGuess ? latestGuess.bearing : 0 }}
              transition={{ type: "spring", stiffness: 140, damping: 14 }}
              className="flex h-14 w-14 items-center justify-center"
            >
              <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                <polygon points="22,4 27,22 22,19 17,22" fill="#C8553D" />
                <polygon points="22,40 27,22 22,25 17,22" fill="#1A355B" />
                <circle cx="22" cy="22" r="3" fill="#FFFDF8" stroke="#1A355B" strokeWidth="1.5" />
              </svg>
            </motion.div>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#1A355B]">
            <Compass size={13} className="text-[#C8553D]" />
            {latestGuess
              ? latestGuess.isMatch
                ? "Sur place !"
                : `${latestGuess.km.toLocaleString("fr-FR")} km • ${latestGuess.cardinal}`
              : "En attente"}
          </span>
        </div>
      </div>

      {/* Autocomplétion pays */}
      {pendingResult ? (
        <GameContinueBar
          label={continueLabel ?? "Voir le score final"}
          summary={`Pays mystère : ${target.name}`}
          subtext={
            pendingResult.won
              ? `Identifié en ${pendingResult.primaryMetric} (${pendingResult.normalizedScore}/1000)`
              : `Dommage — ${pendingResult.primaryMetric}`
          }
          tone="light"
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}

      <CountryAutocomplete
        countries={allCountries}
        excludeIsos={guessedIsos}
        disabled={finished}
        placeholder="Quel pays correspond à cette silhouette ?"
        onSelect={handleGuess}
      />

      {/* Carnet des essais */}
      {guesses.length > 0 ? (
        <div className="space-y-1.5">
          {guesses.map((g, idx) => (
            <div
              key={`${g.country.isoNumeric}-${idx}`}
              className={`grid grid-cols-[1fr_auto_auto_auto] items-center gap-3 rounded-xl border-2 px-3.5 py-2 font-mono text-xs font-bold ${
                g.isMatch
                  ? "border-[#16803C] bg-[#DCFCE7] text-[#14532D]"
                  : "border-[#D6CCB8] bg-[#FFFDF8] text-[#1A355B]"
              }`}
            >
              <span className="truncate font-display text-sm">{g.country.name}</span>
              <span>{g.km.toLocaleString("fr-FR")} km</span>
              <span className="rounded bg-[#EAE1CE] px-1.5 py-0.5">{g.cardinal}</span>
              <span className="text-[#C8553D]">{g.proximity}%</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
