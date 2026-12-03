import type { AvatarIconId } from "@/types/game";

export const AVATAR_OPTIONS: { id: AvatarIconId; label: string }[] = [
  { id: "sun", label: "Soleil" },
  { id: "moon", label: "Lune" },
  { id: "flame", label: "Flamme" },
  { id: "compass", label: "Boussole" },
  { id: "star", label: "Étoile" },
  { id: "coffee", label: "Café" },
  { id: "cat", label: "Chat" },
  { id: "bird", label: "Oiseau" },
  { id: "music", label: "Musique" },
  { id: "book", label: "Livre" },
  { id: "camera", label: "Caméra" },
  { id: "rocket", label: "Fusée" },
];

export const PLAYER_COLORS: { hex: string; label: string }[] = [
  { hex: "#2558F5", label: "Cobalt" },
  { hex: "#D94E2A", label: "Vermillon" },
  { hex: "#16803C", label: "Forêt" },
  { hex: "#C2410C", label: "Terre cuite" },
  { hex: "#0F766E", label: "Pétrole" },
  { hex: "#B45309", label: "Ocre" },
  { hex: "#BE185D", label: "Framboise" },
  { hex: "#334155", label: "Ardoise" },
];
