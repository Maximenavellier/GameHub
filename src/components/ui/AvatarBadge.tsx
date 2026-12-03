"use client";

import {
  Sun,
  Moon,
  Flame,
  Compass,
  Star,
  Coffee,
  Cat,
  Bird,
  Music,
  BookOpen,
  Camera,
  Rocket,
} from "lucide-react";
import type { AvatarIconId } from "@/types/game";

const ICON_MAP = {
  sun: Sun,
  moon: Moon,
  flame: Flame,
  compass: Compass,
  star: Star,
  coffee: Coffee,
  cat: Cat,
  bird: Bird,
  music: Music,
  book: BookOpen,
  camera: Camera,
  rocket: Rocket,
} as const;

interface AvatarBadgeProps {
  avatar: AvatarIconId;
  color: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function AvatarBadge({
  avatar,
  color,
  size = "md",
  className = "",
}: AvatarBadgeProps) {
  const Icon = ICON_MAP[avatar] ?? Star;
  const dims =
    size === "sm"
      ? "h-7 w-7 rounded-lg"
      : size === "lg"
        ? "h-12 w-12 rounded-xl"
        : "h-9 w-9 rounded-xl";
  const iconSize = size === "sm" ? 15 : size === "lg" ? 22 : 18;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center border-2 border-[var(--border-strong)] text-white ${dims} ${className}`}
      style={{ backgroundColor: color }}
      aria-hidden="true"
    >
      <Icon size={iconSize} strokeWidth={2.2} />
    </span>
  );
}
