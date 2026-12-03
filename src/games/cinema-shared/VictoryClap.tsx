"use client";

import { motion, AnimatePresence } from "framer-motion";

interface VictoryClapProps {
  visible: boolean;
  title: string;
}

/**
 * Flash doré + clap de cinéma 35mm animé à la victoire.
 */
export function VictoryClap({ visible, title }: VictoryClapProps) {
  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center"
        >
          {/* Flash doré bref */}
          <motion.div
            initial={{ opacity: 0.55 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: "easeOut" }}
            className="absolute inset-0 bg-[#E0B04B]"
          />

          {/* Clap animé */}
          <motion.div
            initial={{ scale: 0.78, y: 18, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 22 }}
            className="relative flex flex-col items-center"
          >
            <div className="relative w-56">
              {/* Barre supérieure du clap qui se rabat */}
              <motion.div
                initial={{ rotate: -26 }}
                animate={{ rotate: [ -26, 0 ] }}
                transition={{ delay: 0.14, duration: 0.18, ease: "easeIn" }}
                style={{ transformOrigin: "left bottom" }}
                className="h-7 w-full rounded-t-lg border-2 border-[#E0B04B] bg-[repeating-linear-gradient(-55deg,#121318,#121318_12px,#E0B04B_12px,#E0B04B_24px)]"
              />
              {/* Corps de l'ardoise */}
              <div className="rounded-b-xl border-2 border-t-0 border-[#E0B04B] bg-[#161820] px-4 py-4 text-center shadow-[0_10px_0_0_#0A0B0E]">
                <p className="font-mono text-[11px] font-bold tracking-widest text-[#E0B04B]">
                  COUPÉ ! C&apos;EST DANS LA BOÎTE
                </p>
                <p className="mt-1.5 font-cinema text-2xl tracking-wider text-[#F4F2EC]">
                  {title}
                </p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
