"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, TrendingUp } from "lucide-react";
import type { GameProps, RoundDetail } from "@/types/game";
import { createPRNG, seededShuffle } from "@/lib/seed";
import trendsData from "./trends.json";
import { PEAK_YEAR_CONFIG } from "./config";

interface TrendItem {
  id: string;
  term: string;
  category: string;
  peakYear: number;
  spread: number;
  note: string;
}

const ALL_TRENDS = trendsData as TrendItem[];
const MIN_YEAR = 2004;
const MAX_YEAR = 2025;
const YEARS = Array.from(
  { length: MAX_YEAR - MIN_YEAR + 1 },
  (_, i) => MIN_YEAR + i
);
const TOTAL_ROUNDS = 5;

/** Génère une courbe Google Trends réaliste (0..100) culminant exactement à 100 sur peakYear */
function buildTrendCurve(item: TrendItem): number[] {
  const rng = createPRNG(`trend:${item.id}`);
  return YEARS.map((year) => {
    if (year === item.peakYear) return 100;
    const dist = year - item.peakYear;
    // Montée souvent plus rapide que la décroissance
    const sigma = dist < 0 ? item.spread * 0.85 : item.spread * 1.45;
    const gaussian = Math.exp(-(dist * dist) / (2 * sigma * sigma));
    const baseTail = dist > 0 ? 10 : 4;
    const jitter = (rng() - 0.5) * 9;
    return Math.max(2, Math.min(92, Math.round(baseTail + gaussian * 84 + jitter)));
  });
}

function scoreForYearDiff(diff: number): number {
  if (diff === 0) return 200;
  if (diff === 1) return 170;
  if (diff === 2) return 135;
  if (diff === 3) return 100;
  if (diff === 4) return 70;
  if (diff <= 6) return 40;
  return 10;
}

export function PeakYearGame({
  seed,
  mode,
  playerName,
  onComplete,
}: GameProps) {
  const items = useMemo(
    () => seededShuffle(ALL_TRENDS, `peak-year:${seed}`).slice(0, TOTAL_ROUNDS),
    [seed]
  );

  const [roundIdx, setRoundIdx] = useState(0);
  const [selectedYear, setSelectedYear] = useState(2015);
  const [revealed, setRevealed] = useState(false);
  const [roundDetails, setRoundDetails] = useState<RoundDetail[]>([]);
  const [totalPoints, setTotalPoints] = useState(0);

  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    setRoundIdx(0);
    setSelectedYear(2015);
    setRevealed(false);
    setRoundDetails([]);
    setTotalPoints(0);
    startedAtRef.current = Date.now();
  }, [seed]);

  const currentItem = items[roundIdx];
  const curve = useMemo(
    () => (currentItem ? buildTrendCurve(currentItem) : []),
    [currentItem]
  );

  const svgW = 640;
  const svgH = 210;
  const padX = 28;
  const padTop = 26;
  const padBottom = 30;
  const chartW = svgW - padX * 2;
  const chartH = svgH - padTop - padBottom;
  const baseY = padTop + chartH;

  const yearToX = (yr: number) =>
    padX + ((yr - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * chartW;
  const valToY = (val: number) => baseY - (val / 100) * chartH;

  // Chemin SVG de la vraie courbe & chemin aplati sur la ligne de base pour le déploiement
  const { linePath, areaPath, flatLinePath, flatAreaPath } = useMemo(() => {
    const pts = YEARS.map((yr, i) => ({
      x: padX + ((yr - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * chartW,
      y: baseY - ((curve[i] ?? 0) / 100) * chartH,
    }));
    const line = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY} L ${pts[0].x.toFixed(1)} ${baseY} Z`;

    const flatLine = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${baseY}`)
      .join(" ");
    const flatArea = `${flatLine} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY} L ${pts[0].x.toFixed(1)} ${baseY} Z`;

    return {
      linePath: line,
      areaPath: area,
      flatLinePath: flatLine,
      flatAreaPath: flatArea,
    };
  }, [curve, baseY, chartH, chartW]);

  const yearDiff = currentItem ? Math.abs(selectedYear - currentItem.peakYear) : 0;

  const handleConfirm = () => {
    if (revealed || !currentItem) return;
    const pts = scoreForYearDiff(yearDiff);
    setRevealed(true);
    setTotalPoints((p) => p + pts);
    setRoundDetails((prev) => [
      ...prev,
      {
        label: currentItem.term,
        score: pts,
        won: yearDiff <= 2,
        metric: yearDiff === 0 ? "Exact" : `±${yearDiff} an${yearDiff > 1 ? "s" : ""}`,
      },
    ]);
  };

  const handleNextOrFinish = () => {
    if (roundIdx + 1 < TOTAL_ROUNDS) {
      setRoundIdx((i) => i + 1);
      setSelectedYear(2015);
      setRevealed(false);
    } else {
      const normalizedScore = Math.min(1000, totalPoints);
      const durationMs = Date.now() - startedAtRef.current;

      onComplete({
        gameId: PEAK_YEAR_CONFIG.id,
        mode,
        seed,
        normalizedScore,
        won: normalizedScore >= 600,
        durationMs,
        primaryMetric: `${normalizedScore}/1000 pts`,
        sharePattern: roundDetails
          .map((r) => (r.score >= 170 ? "🟦" : r.score >= 100 ? "🟪" : "⬜"))
          .join(""),
        answerRevealed: `Score cumulé sur ${TOTAL_ROUNDS} tendances : ${normalizedScore}/1000`,
        rounds: roundDetails,
        completedAt: new Date().toISOString(),
      });
    }
  };

  const peakX = currentItem ? yearToX(currentItem.peakYear) : 0;
  const peakY = valToY(100);
  const guessX = yearToX(selectedYear);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 text-[#111827]">
      {/* Barre analytique supérieure */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#2563EB] bg-white px-3 py-1 font-mono text-xs font-bold text-[#2563EB]">
            <TrendingUp size={13} />
            TENDANCE {roundIdx + 1}/{TOTAL_ROUNDS}
          </span>
          {playerName ? (
            <span className="rounded-lg border border-[#D1D5DB] bg-[#EBEEF6] px-2.5 py-1 text-xs font-semibold text-[#374151]">
              Tour de {playerName}
            </span>
          ) : null}
        </div>

        <span className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-1 font-mono text-xs font-bold text-[#6D28D9]">
          Score : {totalPoints} / 1000
        </span>
      </div>

      {/* Carte Dashboard Google Trends */}
      {currentItem ? (
        <div className="rounded-2xl border-2 border-[#1F2937] bg-white p-5 shadow-[0_6px_0_0_#1F2937] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-md bg-[#EDE9FE] px-2.5 py-0.5 font-mono text-xs font-bold text-[#6D28D9]">
              {currentItem.category}
            </span>
            <span className="font-mono text-xs text-[#6B7280]">
              Intérêt de recherche Google (2004–2025)
            </span>
          </div>

          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
            « {currentItem.term} »
          </h2>

          {/* Graphique Trends SVG avec déploiement depuis la ligne de base */}
          <div className="mt-4 overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-2">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="block h-auto w-full"
              role="img"
              aria-label={`Frise de popularité pour ${currentItem.term}`}
            >
              {/* Grille horizontale */}
              {[0, 25, 50, 75, 100].map((v) => {
                const y = valToY(v);
                return (
                  <g key={v}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={svgW - padX}
                      y2={y}
                      stroke="#E5E7EB"
                      strokeWidth="1"
                    />
                  </g>
                );
              })}

              {/* Ligne verticale du choix utilisateur */}
              <line
                x1={guessX}
                y1={padTop}
                x2={guessX}
                y2={baseY}
                stroke="#6D28D9"
                strokeWidth="2"
                strokeDasharray="4 4"
              />

              {/* Déploiement dynamique de la vraie courbe depuis la baseline */}
              <motion.path
                initial={{ d: flatAreaPath }}
                animate={{ d: revealed ? areaPath : flatAreaPath }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                fill="#2563EB"
                fillOpacity="0.14"
              />
              <motion.path
                initial={{ d: flatLinePath }}
                animate={{ d: revealed ? linePath : flatLinePath }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                fill="none"
                stroke="#2563EB"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Marqueur qui saute sur l'année pic */}
              {revealed ? (
                <motion.g
                  initial={{ y: baseY - peakY, opacity: 0, scale: 0.5 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  transition={{
                    delay: 0.35,
                    type: "spring",
                    stiffness: 340,
                    damping: 18,
                  }}
                >
                  <circle
                    cx={peakX}
                    cy={peakY}
                    r="6"
                    fill="#2563EB"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                  <rect
                    x={Math.min(svgW - 86, Math.max(10, peakX - 36))}
                    y={peakY - 24}
                    width="72"
                    height="18"
                    rx="5"
                    fill="#2563EB"
                  />
                  <text
                    x={Math.min(svgW - 50, Math.max(46, peakX))}
                    y={peakY - 12}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="ui-monospace, monospace"
                  >
                    PIC {currentItem.peakYear}
                  </text>
                </motion.g>
              ) : null}

              {/* Axe années */}
              {[2004, 2008, 2012, 2016, 2020, 2025].map((yr) => (
                <text
                  key={yr}
                  x={yearToX(yr)}
                  y={svgH - 8}
                  textAnchor="middle"
                  fill="#6B7280"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="ui-monospace, monospace"
                >
                  {yr}
                </text>
              ))}
            </svg>
          </div>

          {/* Curseur frise chronologique */}
          <div className="mt-5">
            <div className="flex items-baseline justify-between">
              <label
                htmlFor="peak-year-slider"
                className="text-xs font-semibold text-[#4B5563]"
              >
                Votre estimation de l&apos;année pic
              </label>
              <span className="font-mono text-2xl font-bold text-[#6D28D9]">
                {selectedYear}
              </span>
            </div>

            <input
              id="peak-year-slider"
              type="range"
              min={MIN_YEAR}
              max={MAX_YEAR}
              step={1}
              disabled={revealed}
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="mt-2 h-2.5 w-full cursor-pointer accent-[#2563EB] disabled:cursor-default"
            />
            <div className="mt-1 flex justify-between font-mono text-[11px] text-[#6B7280]">
              <span>2004</span>
              <span>2010</span>
              <span>2015</span>
              <span>2020</span>
              <span>2025</span>
            </div>
          </div>

          {/* Action / Feedback */}
          <div className="mt-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            {!revealed ? (
              <button
                type="button"
                onClick={handleConfirm}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#1F2937] bg-[#2563EB] px-5 py-3 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#1D4ED8] active:translate-y-[2px]"
              >
                <Check size={16} />
                <span>Valider {selectedYear}</span>
              </button>
            ) : (
              <>
                <div>
                  <p className="font-display text-base font-bold text-[#111827]">
                    {yearDiff === 0
                      ? `Exact ! Pic en ${currentItem.peakYear} (+200 pts)`
                      : `Pic en ${currentItem.peakYear} — écart de ${yearDiff} an${yearDiff > 1 ? "s" : ""} (+${scoreForYearDiff(yearDiff)} pts)`}
                  </p>
                  <p className="mt-0.5 text-xs text-[#4B5563]">
                    {currentItem.note}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleNextOrFinish}
                  className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#1F2937] bg-[#6D28D9] px-5 py-2.5 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#4C1D95] active:translate-y-[2px]"
                >
                  <span>
                    {roundIdx + 1 < TOTAL_ROUNDS
                      ? "Tendance suivante"
                      : "Voir le bilan"}
                  </span>
                  <ArrowRight size={15} />
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
