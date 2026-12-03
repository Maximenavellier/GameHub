"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Flag } from "lucide-react";
import type { GameProps, GameResult } from "@/types/game";
import { seededPick, seededShuffle } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import {
  bearingDegrees,
  bearingToCardinalFr,
  distanceKm,
  getGeoCountries,
  type GeoCountry,
} from "@/games/geo-bonus-shared/countries";
import { CountryAutocomplete } from "@/games/geo-bonus-shared/CountryAutocomplete";
import { FLAGLE_CONFIG } from "./config";

const MAX_ATTEMPTS = 6;

interface FlagleGuess {
  country: GeoCountry;
  km: number;
  cardinal: string;
  isMatch: boolean;
}

export function FlagleGame({
  seed,
  mode,
  continueLabel,
  playerName,
  onComplete,
}: GameProps) {
  const allCountries = useMemo(() => getGeoCountries(), []);
  const target = useMemo(
    () => seededPick(allCountries, `flagle:${seed}`),
    [allCountries, seed]
  );

  // Ordre déterministe de révélation des 6 tuiles (0..5)
  const tileOrder = useMemo(
    () => seededShuffle([0, 1, 2, 3, 4, 5], `flagle-tiles:${seed}`),
    [seed]
  );

  const [guesses, setGuesses] = useState<FlagleGuess[]>([]);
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

  // 1 tuile révélée dès le départ, puis +1 à chaque essai raté (et toutes à la fin)
  const revealedTiles = useMemo(() => {
    if (finished) return new Set([0, 1, 2, 3, 4, 5]);
    const count = Math.min(6, 1 + guesses.length);
    return new Set(tileOrder.slice(0, count));
  }, [finished, guesses.length, tileOrder]);

  const guessedIsos = useMemo(
    () => new Set(guesses.map((g) => g.country.isoNumeric)),
    [guesses]
  );

  const handleGuess = (picked: GeoCountry) => {
    if (finished) return;
    const isMatch = picked.isoNumeric === target.isoNumeric;
    const km = isMatch ? 0 : distanceKm(picked.centroid, target.centroid);
    const cardinal = isMatch
      ? "OK"
      : bearingToCardinalFr(bearingDegrees(picked.centroid, target.centroid));

    const nextGuesses: FlagleGuess[] = [
      ...guesses,
      { country: picked, km, cardinal, isMatch },
    ];
    setGuesses(nextGuesses);

    if (isMatch || nextGuesses.length >= MAX_ATTEMPTS) {
      setFinished(true);
      setWon(isMatch);
      const durationMs = Date.now() - startedAtRef.current;
      const scoreByTry = [1000, 880, 760, 640, 520, 420];
      const score = isMatch ? (scoreByTry[nextGuesses.length - 1] ?? 420) : 0;

      if (isMatch) {
        sfx.playStamp();
      } else {
        sfx.playError();
      }

      setPendingResult({
        gameId: FLAGLE_CONFIG.id,
        mode,
        seed,
        normalizedScore: score,
        won: isMatch,
        durationMs,
        primaryMetric: isMatch
          ? `${nextGuesses.length}/${MAX_ATTEMPTS} essais`
          : "Échec",
        tieBreaker: isMatch ? nextGuesses.length : MAX_ATTEMPTS + 1,
        sharePattern: nextGuesses
          .map((g) => (g.isMatch ? "🟩" : "🟥"))
          .join(""),
        answerRevealed: target.name,
        rounds: [
          {
            label: "Duel de Drapeaux",
            score,
            won: isMatch,
            metric: isMatch ? `${nextGuesses.length}/6` : "X/6",
          },
        ],
        completedAt: new Date().toISOString(),
      });
    } else {
      sfx.playFlip();
    }
  };

  const flagUrl = `https://flagcdn.com/w640/${target.iso2}.png`;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 text-[#1A355B]">
      {/* En-tête tampon passeport */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded border-2 border-[#1A355B] bg-[#FFFDF8] px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider">
          <Flag size={13} className="text-[#C8553D]" />
          TUILES {revealedTiles.size}/6 • ESSAI{" "}
          {Math.min(guesses.length + 1, MAX_ATTEMPTS)}/{MAX_ATTEMPTS}
        </span>

        {playerName ? (
          <span className="rounded border border-[#C7BFA9] bg-[#EAE1CE] px-2.5 py-1 text-xs font-semibold">
            {playerName}
          </span>
        ) : null}
      </div>

      {/* Drapeau masqué par 6 tuiles à retournement 3D + ondulation en fin de manche */}
      <div className="rounded-2xl border-2 border-[#1A355B] bg-[#FFFDF8] p-5 shadow-[0_6px_0_0_#1A355B]">
        <motion.div
          animate={
            finished
              ? {
                  rotate: [0, -1.6, 1.6, -1, 0],
                  skewY: [0, 1.2, -1.2, 0.8, 0],
                }
              : { rotate: 0, skewY: 0 }
          }
          transition={
            finished
              ? { repeat: Infinity, duration: 2.2, ease: "easeInOut" }
              : undefined
          }
          className="relative mx-auto aspect-[3/2] w-full max-w-[420px] overflow-hidden rounded-xl border-2 border-[#1A355B] bg-[#EAE1CE]"
        >
          {/* Drapeau réel */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={flagUrl}
            alt="Drapeau mystère"
            className="h-full w-full object-cover select-none"
            draggable={false}
          />

          {/* Grille 3x2 de 6 tuiles qui se retournent en 3D */}
          <div className="absolute inset-0 grid grid-cols-3 grid-rows-2">
            {[0, 1, 2, 3, 4, 5].map((tileIdx) => {
              const isRevealed = revealedTiles.has(tileIdx);
              return (
                <motion.div
                  key={tileIdx}
                  initial={false}
                  animate={
                    isRevealed
                      ? { rotateY: 90, opacity: 0 }
                      : { rotateY: 0, opacity: 1 }
                  }
                  transition={{ duration: 0.42, ease: "easeInOut" }}
                  style={{ backfaceVisibility: "hidden" }}
                  className="flex items-center justify-center border border-[#FFFDF8]/40 bg-[#1A355B] font-mono text-lg font-bold text-[#F5EFE2]/80 select-none"
                >
                  {tileIdx + 1}
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {finished ? (
          <p className="mt-3 text-center font-display text-lg font-bold text-[#1A355B]">
            {won ? `Bravo ! C'est ${target.name}` : `Réponse : ${target.name}`}
          </p>
        ) : null}
      </div>

      {/* Autocomplétion pays */}
      {pendingResult ? (
        <GameContinueBar
          label={continueLabel ?? "Voir le score final"}
          summary={`Drapeau : ${target.name}`}
          subtext={
            pendingResult.won
              ? `Trouvé en ${pendingResult.primaryMetric} (${pendingResult.normalizedScore}/1000)`
              : "Toutes les tuiles ont été révélées."
          }
          tone="light"
          onContinue={() => onComplete(pendingResult)}
        />
      ) : null}

      <CountryAutocomplete
        countries={allCountries}
        excludeIsos={guessedIsos}
        disabled={finished}
        placeholder="Quel pays correspond à ce drapeau ?"
        onSelect={handleGuess}
      />

      {/* Historique des essais */}
      {guesses.length > 0 ? (
        <div className="space-y-1.5">
          {guesses.map((g, idx) => (
            <div
              key={`${g.country.isoNumeric}-${idx}`}
              className={`flex items-center justify-between rounded-xl border-2 px-3.5 py-2 font-mono text-xs font-bold ${
                g.isMatch
                  ? "border-[#16803C] bg-[#DCFCE7] text-[#14532D]"
                  : "border-[#D6CCB8] bg-[#FFFDF8] text-[#1A355B]"
              }`}
            >
              <span className="font-display text-sm">{g.country.name}</span>
              <span className="flex items-center gap-2">
                <span>
                  {g.isMatch ? "TROUVÉ !" : `${g.km.toLocaleString("fr-FR")} km`}
                </span>
                {!g.isMatch ? (
                  <span className="rounded bg-[#EAE1CE] px-1.5 py-0.5 text-[#C8553D]">
                    {g.cardinal}
                  </span>
                ) : null}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
