"use client";

import { motion, AnimatePresence } from "framer-motion";

export type CarMood = "idle" | "turbo" | "cruise" | "stall";

interface PixelTrackProps {
  /** Progression 0..1 le long de la piste */
  progress: number;
  mood: CarMood;
  roundLabel: string;
}

/**
 * Piste animée en pixel-art 16-bit avec bolide pixel qui fonce (turbo + étincelles),
 * avance tranquillement (cruise) ou cale avec nuage de fumée noire (stall).
 */
export function PixelTrack({ progress, mood, roundLabel }: PixelTrackProps) {
  const clamped = Math.max(0.04, Math.min(0.88, progress));

  return (
    <div className="relative overflow-hidden rounded-xl border-2 border-[#38BDF8] bg-[#0D1021] p-3 shadow-[0_5px_0_0_#070914]">
      {/* En-tête piste */}
      <div className="mb-2 flex items-center justify-between font-pixel text-[10px]">
        <span className="text-[#38BDF8]">PISTE KRILLION 16-BIT</span>
        <span
          className={
            mood === "turbo"
              ? "text-[#FACC15]"
              : mood === "stall"
                ? "text-[#F87171]"
                : "text-[#94A3B8]"
          }
        >
          {mood === "turbo"
            ? "TURBO !"
            : mood === "cruise"
              ? "EN ROUTE !"
              : mood === "stall"
                ? "MOTEUR CALÉ !"
                : roundLabel}
        </span>
      </div>

      {/* Scène pixel-art */}
      <div className="relative h-20 w-full overflow-hidden rounded-lg border-2 border-[#252D4F] bg-[#161E3A]">
        {/* Étoiles & reliefs pixelisés 16-bit */}
        <span aria-hidden="true" className="absolute left-[9%] top-2 h-1 w-1 bg-[#FACC15]/80" />
        <span aria-hidden="true" className="absolute left-[37%] top-1.5 h-1 w-1 bg-white/70" />
        <span aria-hidden="true" className="absolute left-[76%] top-2.5 h-1 w-1 bg-[#38BDF8]/80" />
        <div
          aria-hidden="true"
          className="absolute bottom-9 left-[6%] h-4 w-12 bg-[#1D274B]"
        />
        <div
          aria-hidden="true"
          className="absolute bottom-9 left-[10%] h-6 w-6 bg-[#1D274B]"
        />
        <div
          aria-hidden="true"
          className="absolute bottom-9 left-[46%] h-5 w-14 bg-[#1D274B]"
        />
        <div
          aria-hidden="true"
          className="absolute bottom-9 left-[72%] h-4 w-10 bg-[#1D274B]"
        />

        {/* Nuages pixelisés */}
        <div
          aria-hidden="true"
          className="absolute left-[14%] top-2 h-2 w-8 bg-[#33416B]"
        />
        <div
          aria-hidden="true"
          className="absolute left-[58%] top-3 h-2 w-10 bg-[#33416B]"
        />

        {/* Ligne d'arrivée damier à droite */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 right-2 top-8 w-3"
          style={{
            backgroundImage:
              "repeating-conic-gradient(#FFFFFF 0% 25%, #111827 0% 50%)",
            backgroundSize: "6px 6px",
          }}
        />

        {/* Route bitume 16-bit */}
        <div className="absolute bottom-0 left-0 right-0 h-9 border-t-2 border-[#475569] bg-[#1E2436]">
          <div className="flex h-full items-center justify-around px-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <span key={i} className="h-1 w-4 bg-[#FACC15]/70" />
            ))}
          </div>
        </div>

        {/* Bolide pixel-art animé */}
        <motion.div
          animate={{
            left: `${clamped * 100}%`,
            y:
              mood === "turbo"
                ? [0, -6, 0]
                : mood === "stall"
                  ? [0, 1, -1, 1, 0]
                  : 0,
            x: mood === "stall" ? [0, -3, 3, -2, 0] : 0,
          }}
          transition={{
            left: { type: "spring", stiffness: 110, damping: 16 },
            y: { duration: 0.35 },
            x: mood === "stall" ? { duration: 0.36 } : undefined,
          }}
          className="absolute bottom-2 flex items-center"
        >
          {/* Flamme turbo + étincelles pixel */}
          <AnimatePresence>
            {mood === "turbo" ? (
              <motion.div
                initial={{ opacity: 0, scaleX: 0.2 }}
                animate={{ opacity: 1, scaleX: [1, 1.35, 0.9] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45 }}
                className="mr-0.5 flex items-center"
              >
                <span className="h-2 w-3 bg-[#FACC15]" />
                <span className="h-3 w-4 bg-[#F97316]" />
                <span className="h-2 w-2 bg-[#EF4444]" />
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Fumée noire pixelisée en cas de flop / calage */}
          <AnimatePresence>
            {mood === "stall" ? (
              <div className="absolute -top-6 left-2 flex gap-1">
                {[0, 1, 2].map((s) => (
                  <motion.span
                    key={s}
                    initial={{ opacity: 0.95, y: 4, scale: 0.7 }}
                    animate={{ opacity: 0, y: -16, scale: 1.4 }}
                    transition={{ delay: s * 0.14, duration: 0.75 }}
                    className="h-3 w-3 border border-[#475569] bg-[#0F172A]"
                  />
                ))}
              </div>
            ) : null}
          </AnimatePresence>

          {/* Voiture de course pixel-art SVG crispEdges */}
          <svg
            width="52"
            height="26"
            viewBox="0 0 26 13"
            shapeRendering="crispEdges"
            aria-label="Bolide pixel-art"
          >
            {/* Aileron */}
            <rect x="1" y="3" width="3" height="2" fill="#FACC15" />
            <rect x="2" y="5" width="2" height="2" fill="#B91C1C" />
            {/* Carrosserie rouge arcade */}
            <rect x="3" y="6" width="19" height="4" fill="#EF4444" />
            <rect x="7" y="3" width="9" height="3" fill="#EF4444" />
            {/* Cockpit cyan */}
            <rect x="10" y="4" width="5" height="2" fill="#38BDF8" />
            {/* Bande blanche racing */}
            <rect x="4" y="7" width="17" height="1" fill="#F8FAFC" />
            {/* Phare avant */}
            <rect x="22" y="7" width="2" height="2" fill="#FACC15" />
            {/* Roues */}
            <rect x="5" y="9" width="4" height="4" fill="#0F172A" />
            <rect x="6" y="10" width="2" height="2" fill="#94A3B8" />
            <rect x="16" y="9" width="4" height="4" fill="#0F172A" />
            <rect x="17" y="10" width="2" height="2" fill="#94A3B8" />
          </svg>
        </motion.div>
      </div>
    </div>
  );
}
