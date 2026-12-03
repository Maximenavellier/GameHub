"use client";

import {
  Activity,
  BarChart3,
  Blocks,
  Clapperboard,
  Compass,
  Disc3,
  FileSearch,
  Film,
  Flag,
  Gamepad2,
  Globe,
  Grid3X3,
  Hexagon,
  Layers,
  Palette,
  Plane,
  Scale,
  Scissors,
  Sparkles,
  Tag,
  TrendingUp,
} from "lucide-react";
import type { GameConfig } from "@/types/game";

const MAP = {
  grid: Grid3X3,
  film: Film,
  globe: Globe,
  compass: Compass,
  scale: Scale,
  "bar-chart": BarChart3,
  sparkles: Sparkles,
  clapperboard: Clapperboard,
  gamepad: Gamepad2,
  layers: Layers,
  plane: Plane,
  "trending-up": TrendingUp,
  activity: Activity,
  blocks: Blocks,
  "file-search": FileSearch,
  flag: Flag,
  hexagon: Hexagon,
  disc: Disc3,
  tag: Tag,
  scissors: Scissors,
  palette: Palette,
} as const;

export function GameIcon({
  icon,
  size = 20,
  className = "",
}: {
  icon: GameConfig["icon"];
  size?: number;
  className?: string;
}) {
  const Icon = MAP[icon] ?? Grid3X3;
  return <Icon size={size} strokeWidth={2.1} className={className} />;
}
