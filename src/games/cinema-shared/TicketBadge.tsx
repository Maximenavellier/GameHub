"use client";

import type { ReactNode } from "react";

interface TicketBadgeProps {
  children: ReactNode;
  tone?: "gold" | "velvet" | "neutral";
  className?: string;
}

/**
 * Badge façon ticket de cinéma 35mm avec encoches latérales nettes.
 */
export function TicketBadge({
  children,
  tone = "gold",
  className = "",
}: TicketBadgeProps) {
  const toneClass =
    tone === "gold"
      ? "border-[#E0B04B]/70 bg-[#E0B04B]/12 text-[#F2CB6B]"
      : tone === "velvet"
        ? "border-[#D63B4F]/70 bg-[#B82538]/20 text-[#FF8A97]"
        : "border-[#3A3F52] bg-[#1D202A] text-[#C9CDD9]";

  return (
    <span
      className={`relative inline-flex items-center gap-1.5 rounded-md border px-3 py-1 font-mono text-xs font-semibold tracking-wide ${toneClass} ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-[5px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-r border-inherit bg-[#121318]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-[5px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-l border-inherit bg-[#121318]"
      />
      {children}
    </span>
  );
}
