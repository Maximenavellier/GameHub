"use client";

import { useGameHubStore } from "@/store/useGameHubStore";

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!useGameHubStore.getState().soundEnabled) return null;
  try {
    if (!audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === "suspended") {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function tone(
  freq: number,
  durationSec: number,
  options: {
    type?: OscillatorType;
    gain?: number;
    endFreq?: number;
    delaySec?: number;
  } = {}
): void {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + (options.delaySec ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = options.type ?? "sine";
    osc.frequency.setValueAtTime(freq, now);
    if (options.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, options.endFreq),
        now + durationSec
      );
    }
    const maxGain = Math.min(0.14, options.gain ?? 0.08);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(maxGain, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Silence en cas de restriction navigateur
  }
}

/** Petit clic tactile / validation case */
export function playPop(): void {
  tone(520, 0.075, { type: "triangle", gain: 0.06, endFreq: 740 });
}

/** Retournement doux de tuile */
export function playFlip(): void {
  tone(320, 0.09, { type: "sine", gain: 0.055, endFreq: 480 });
}

/** Accord ascendant chaleureux de victoire */
export function playSuccess(): void {
  tone(523.25, 0.14, { type: "triangle", gain: 0.08, delaySec: 0 });
  tone(659.25, 0.14, { type: "triangle", gain: 0.08, delaySec: 0.08 });
  tone(783.99, 0.24, { type: "triangle", gain: 0.09, delaySec: 0.16 });
}

/** Douce tonalité descendante sur erreur / défaite */
export function playError(): void {
  tone(240, 0.14, { type: "sawtooth", gain: 0.045, endFreq: 165 });
  tone(175, 0.18, {
    type: "triangle",
    gain: 0.055,
    endFreq: 120,
    delaySec: 0.08,
  });
}

/** Clap sec de cinéma + petit brillant doré */
export function playClap(): void {
  tone(900, 0.045, { type: "square", gain: 0.07, endFreq: 180 });
  tone(587.33, 0.16, { type: "triangle", gain: 0.08, delaySec: 0.14 });
  tone(880, 0.26, { type: "triangle", gain: 0.09, delaySec: 0.22 });
}

/** Lâcher physique sur Tabletopple */
export function playDrop(): void {
  tone(380, 0.11, { type: "sine", gain: 0.07, endFreq: 210 });
}

/** Impact sourd quand un bloc chute */
export function playThud(): void {
  tone(145, 0.22, { type: "triangle", gain: 0.11, endFreq: 55 });
}

/** Coupe nette Bauhaus (50/50) */
export function playSlice(): void {
  tone(880, 0.08, { type: "triangle", gain: 0.06, endFreq: 310 });
}

/** Cliquetis de pièces (Le Juste Prix) */
export function playCoin(): void {
  tone(987.77, 0.09, { type: "sine", gain: 0.07, delaySec: 0 });
  tone(1318.51, 0.22, { type: "sine", gain: 0.085, delaySec: 0.07 });
}

/** Turbo 16-bit (Krillion / Statlas) */
export function playBoost(): void {
  tone(440, 0.08, { type: "square", gain: 0.05, delaySec: 0 });
  tone(554.37, 0.08, { type: "square", gain: 0.05, delaySec: 0.06 });
  tone(659.25, 0.09, { type: "square", gain: 0.05, delaySec: 0.12 });
  tone(880, 0.2, { type: "square", gain: 0.06, delaySec: 0.18 });
}

/** Tampon passeport sec (Silhouette) */
export function playStamp(): void {
  tone(190, 0.08, { type: "triangle", gain: 0.11, endFreq: 95 });
  tone(659.25, 0.18, { type: "triangle", gain: 0.07, delaySec: 0.1 });
}

export const sfx = {
  playPop,
  playFlip,
  playSuccess,
  playError,
  playClap,
  playDrop,
  playThud,
  playSlice,
  playCoin,
  playBoost,
  playStamp,
};
