"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

interface GameContinueBarProps {
  label: string;
  summary?: string;
  subtext?: string;
  tone?: "light" | "dark" | "gold" | "pixel";
  onContinue: () => void;
}

/**
 * Bandeau persistant affiché à la fin d'une manche ou d'une partie.
 * Supprime les transitions automatiques : le joueur clique ou appuie sur Entrée / Espace
 * (avec délai d'armement de 250ms pour éviter de sauter l'écran après une validation clavier).
 */
export function GameContinueBar({
  label,
  summary,
  subtext,
  tone = "light",
  onContinue,
}: GameContinueBarProps) {
  const armedRef = useRef(false);
  const onContinueRef = useRef(onContinue);

  useEffect(() => {
    onContinueRef.current = onContinue;
  }, [onContinue]);

  useEffect(() => {
    armedRef.current = false;
    const armTimer = setTimeout(() => {
      armedRef.current = true;
    }, 250);

    const onKeyDown = (e: KeyboardEvent) => {
      if (!armedRef.current) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT")
      ) {
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onContinueRef.current();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(armTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const containerClass =
    tone === "dark"
      ? "border-[#E0B04B]/70 bg-[#191B22] text-[#F4F2EC] shadow-[0_6px_0_0_#0A0B0E]"
      : tone === "pixel"
        ? "border-[#22C55E] bg-[#191C2B] text-[#F3F4F6] shadow-[0_6px_0_0_#0A0C14]"
        : tone === "gold"
          ? "border-[#181A1F] bg-[#FFFBEB] text-[#181A1F] shadow-[0_6px_0_0_#181A1F]"
          : "border-[#181A1F] bg-white text-[#181A1F] shadow-[0_6px_0_0_#181A1F]";

  const buttonClass =
    tone === "dark"
      ? "border-[#121318] bg-[#E0B04B] text-[#121318] shadow-[0_3px_0_0_#8A6518]"
      : tone === "pixel"
        ? "border-[#0A0D1C] bg-[#FACC15] text-[#0A0D1C] shadow-[0_3px_0_0_#A16207] font-pixel text-xs"
        : "border-[#181A1F] bg-[#16803C] text-white shadow-[0_3px_0_0_#0F5729]";

  const subtextClass =
    tone === "dark" || tone === "pixel" ? "text-[#B4BAC9]" : "text-[#595E6B]";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className={`flex w-full flex-col justify-between gap-3 rounded-2xl border-2 p-4 sm:flex-row sm:items-center sm:px-5 ${containerClass}`}
    >
      <div className="min-w-0">
        {summary ? (
          <p className="font-display text-base font-bold sm:text-lg">
            {summary}
          </p>
        ) : null}
        {subtext ? (
          <p className={`mt-0.5 text-xs sm:text-sm ${subtextClass}`}>
            {subtext}
          </p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onContinue}
        className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 px-5 py-2.5 font-display text-sm font-bold transition-transform hover:brightness-105 active:translate-y-[2px] ${buttonClass}`}
      >
        <span>{label}</span>
        <ArrowRight size={16} />
      </button>
    </motion.div>
  );
}
