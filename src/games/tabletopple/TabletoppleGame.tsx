"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Matter from "matter-js";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
} from "lucide-react";
import type { GameProps, RoundDetail } from "@/types/game";
import { createPRNG } from "@/lib/seed";
import { TABLETOPPLE_CONFIG } from "./config";

type MaterialKind = "wood" | "copper" | "iron";

interface BlockSpec {
  id: string;
  material: MaterialKind;
  weight: 1 | 4 | 36;
  label: string;
}

interface PlacedBlock extends BlockSpec {
  x: number; // centre X en px
}

interface RenderBlock extends PlacedBlock {
  y: number;
  angle: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  kind: "dust" | "confetti";
  rot: number;
  vrot: number;
}

const CANVAS_W = 720;
const CANVAS_H = 380;
const TABLE_EDGE_X = 330;
const TABLE_TOP_Y = 290;
const BLOCK_W = 136;
const BLOCK_H = 34;
const SIM_DURATION_MS = 3000;
const TOTAL_ROUNDS = 3;

const MATERIAL_STYLES: Record<
  MaterialKind,
  { fill: string; stroke: string; grain: string; text: string; badgeBg: string }
> = {
  wood: {
    fill: "#D4A56A",
    stroke: "#7C5226",
    grain: "#BC884B",
    text: "#4A2E11",
    badgeBg: "#E8C794",
  },
  copper: {
    fill: "#C47247",
    stroke: "#6B3419",
    grain: "#D98E64",
    text: "#3D1B0A",
    badgeBg: "#E6A37E",
  },
  iron: {
    fill: "#4B525E",
    stroke: "#1F232A",
    grain: "#646D7C",
    text: "#F3F4F6",
    badgeBg: "#2E333C",
  },
};

function generateRoundsForSeed(seed: string): BlockSpec[][] {
  const rng = createPRNG(`tabletopple:${seed}`);
  const presets: MaterialKind[][] = [
    ["copper", "wood", "wood"],
    ["iron", "copper", "wood", "wood"],
    ["iron", "copper", "copper", "wood", "wood"],
  ];

  // Ajoute une légère variété déterministe sur les ordres et matériaux
  return presets.map((base, rIdx) => {
    const arr = [...base];
    if (rIdx === 0 && rng() > 0.5) arr[1] = "copper";
    if (rIdx === 1 && rng() > 0.5) arr[2] = "copper";
    return arr.map((mat, bIdx) => ({
      id: `r${rIdx}-b${bIdx}`,
      material: mat,
      weight: mat === "wood" ? 1 : mat === "copper" ? 4 : 36,
      label: mat === "wood" ? "×1" : mat === "copper" ? "×4" : "×36",
    }));
  });
}

function initialBlocksForRound(specs: BlockSpec[]): PlacedBlock[] {
  return specs.map((spec, idx) => ({
    ...spec,
    x: Math.max(90, TABLE_EDGE_X - BLOCK_W * 0.65 + idx * 14),
  }));
}

export function TabletoppleGame({
  seed,
  mode,
  playerName,
  onComplete,
}: GameProps) {
  const roundSpecs = useMemo(() => generateRoundsForSeed(seed), [seed]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [blocks, setBlocks] = useState<PlacedBlock[]>(() =>
    initialBlocksForRound(roundSpecs[0])
  );
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [simState, setSimState] = useState<"placing" | "running" | "settled">(
    "placing"
  );
  const [simTimeLeft, setSimTimeLeft] = useState(3.0);
  const [roundOverhang, setRoundOverhang] = useState<number | null>(null);
  const [didFall, setDidFall] = useState(false);
  const [shakeCanvas, setShakeCanvas] = useState(false);
  const [roundResults, setRoundResults] = useState<RoundDetail[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderBlocksRef = useRef<RenderBlock[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const draggingIdxRef = useRef<number | null>(null);
  const dragOffsetXRef = useRef<number>(0);
  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const simRafRef = useRef<number>(0);
  const startedAtRef = useRef<number>(Date.now());

  // Reset complet si la seed change
  useEffect(() => {
    cancelAnimationFrame(simRafRef.current);
    setRoundIdx(0);
    setBlocks(initialBlocksForRound(roundSpecs[0]));
    setSelectedIdx(0);
    setSimState("placing");
    setSimTimeLeft(3.0);
    setRoundOverhang(null);
    setDidFall(false);
    setShakeCanvas(false);
    setRoundResults([]);
    particlesRef.current = [];
    startedAtRef.current = Date.now();
  }, [roundSpecs]);

  // Synchronise renderBlocksRef pendant la phase de placement
  useEffect(() => {
    if (simState !== "placing") return;
    renderBlocksRef.current = blocks.map((b, idx) => ({
      ...b,
      y: TABLE_TOP_Y - BLOCK_H / 2 - idx * BLOCK_H,
      angle: 0,
    }));
  }, [blocks, simState]);

  const drawScene = useCallback(
    (highlightRuler: boolean, liveOverhang: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // 1. Fond papier millimétré crème d'architecte
      ctx.fillStyle = "#F6F2E8";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.strokeStyle = "#E5DEC9";
      ctx.lineWidth = 1;
      for (let x = 0; x <= CANVAS_W; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, CANVAS_H);
        ctx.stroke();
      }
      for (let y = 0; y <= CANVAS_H; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(CANVAS_W, y + 0.5);
        ctx.stroke();
      }

      // Ligne verticale repère du bord de table (0.0)
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "#B45309AA";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(TABLE_EDGE_X, 24);
      ctx.lineTo(TABLE_EDGE_X, TABLE_TOP_Y);
      ctx.stroke();
      ctx.restore();

      // 2. Règle graduée en haut (unités de longueur de bloc : 0.0 -> 2.5)
      const rulerY = 24;
      const rulerH = 26;
      ctx.fillStyle = highlightRuler ? "#FEF3C7" : "#EFE9D8";
      ctx.fillRect(TABLE_EDGE_X, rulerY, CANVAS_W - TABLE_EDGE_X - 12, rulerH);
      ctx.strokeStyle = highlightRuler ? "#D97706" : "#C4B99E";
      ctx.lineWidth = highlightRuler ? 2 : 1.5;
      ctx.strokeRect(
        TABLE_EDGE_X,
        rulerY,
        CANVAS_W - TABLE_EDGE_X - 12,
        rulerH
      );

      // Graduations 0.0, 0.5, 1.0, 1.5, 2.0, 2.5
      ctx.font = "600 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      for (let u = 0; u <= 2.5; u += 0.25) {
        const gx = TABLE_EDGE_X + u * BLOCK_W;
        if (gx > CANVAS_W - 14) break;
        const isMajor = Math.abs(u % 0.5) < 0.01;
        ctx.strokeStyle =
          u === 1.0
            ? "#16803C"
            : highlightRuler
              ? "#B45309"
              : "#7A705C";
        ctx.lineWidth = isMajor ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(gx, rulerY + rulerH);
        ctx.lineTo(gx, rulerY + (isMajor ? 12 : 18));
        ctx.stroke();

        if (isMajor) {
          ctx.fillStyle = u === 1.0 ? "#16803C" : "#4A4335";
          ctx.fillText(u.toFixed(1), gx, rulerY + 10);
        }
      }

      // Ligne repère 1.0 (seuil de prestige)
      const oneX = TABLE_EDGE_X + BLOCK_W;
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = highlightRuler ? "#16803C" : "#16803C55";
      ctx.lineWidth = highlightRuler ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(oneX, rulerY + rulerH);
      ctx.lineTo(oneX, TABLE_TOP_Y);
      ctx.stroke();
      ctx.restore();

      // Marqueur de dépassement courant
      if (liveOverhang > 0) {
        const markerX = Math.min(
          CANVAS_W - 16,
          TABLE_EDGE_X + liveOverhang * BLOCK_W
        );
        ctx.fillStyle = highlightRuler ? "#16803C" : "#B45309";
        ctx.beginPath();
        ctx.moveTo(markerX, rulerY + rulerH + 2);
        ctx.lineTo(markerX - 6, rulerY + rulerH + 11);
        ctx.lineTo(markerX + 6, rulerY + rulerH + 11);
        ctx.closePath();
        ctx.fill();
      }

      // 3. Table d'atelier (plateau acier brossé + structure bois chaud)
      // Pieds / structure bois
      ctx.fillStyle = "#8C5A2B";
      ctx.fillRect(0, TABLE_TOP_Y + 12, TABLE_EDGE_X - 6, CANVAS_H - TABLE_TOP_Y - 12);
      ctx.fillStyle = "#6E441E";
      ctx.fillRect(TABLE_EDGE_X - 24, TABLE_TOP_Y + 12, 18, CANVAS_H - TABLE_TOP_Y - 12);

      // Plateau acier brossé
      const steelGrad = ctx.createLinearGradient(0, TABLE_TOP_Y, 0, TABLE_TOP_Y + 14);
      steelGrad.addColorStop(0, "#B8BFC9");
      steelGrad.addColorStop(0.5, "#8E96A3");
      steelGrad.addColorStop(1, "#69717D");
      ctx.fillStyle = steelGrad;
      ctx.fillRect(0, TABLE_TOP_Y, TABLE_EDGE_X, 14);
      ctx.strokeStyle = "#333842";
      ctx.lineWidth = 2;
      ctx.strokeRect(-2, TABLE_TOP_Y, TABLE_EDGE_X + 2, 14);

      // 4. Blocs (bois x1, cuivre x4, fonte x36)
      renderBlocksRef.current.forEach((b, idx) => {
        const st = MATERIAL_STYLES[b.material];
        const isSelected = simState === "placing" && idx === selectedIdx;

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);

        // Corps du bloc
        ctx.fillStyle = st.fill;
        ctx.fillRect(-BLOCK_W / 2, -BLOCK_H / 2, BLOCK_W, BLOCK_H);

        // Texture subtile (veines bois / stries métal)
        ctx.strokeStyle = st.grain;
        ctx.lineWidth = 1;
        for (let line = -10; line <= 10; line += 7) {
          ctx.beginPath();
          ctx.moveTo(-BLOCK_W / 2 + 6, line);
          ctx.lineTo(BLOCK_W / 2 - 6, line);
          ctx.stroke();
        }

        // Bordure franche
        ctx.strokeStyle = isSelected ? "#B45309" : st.stroke;
        ctx.lineWidth = isSelected ? 3 : 2;
        ctx.strokeRect(-BLOCK_W / 2, -BLOCK_H / 2, BLOCK_W, BLOCK_H);

        // Badge gravé central
        ctx.fillStyle = st.badgeBg;
        ctx.fillRect(-22, -10, 44, 20);
        ctx.strokeStyle = st.stroke;
        ctx.lineWidth = 1;
        ctx.strokeRect(-22, -10, 44, 20);

        ctx.fillStyle = st.text;
        ctx.font = "700 12px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(b.label, 0, 1);

        ctx.restore();
      });

      // 5. Particules (poussière ou confettis sobres)
      for (const p of particlesRef.current) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.kind === "dust") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
        }
        ctx.restore();
      }
    },
    [selectedIdx, simState]
  );

  // Redessin réactif en mode placement
  useEffect(() => {
    if (simState !== "placing") return;
    const maxRight = blocks.reduce(
      (max, b) => Math.max(max, b.x + BLOCK_W / 2),
      TABLE_EDGE_X
    );
    const previewOverhang = Math.max(0, (maxRight - TABLE_EDGE_X) / BLOCK_W);
    drawScene(false, previewOverhang);
  }, [blocks, selectedIdx, simState, drawScene]);

  const spawnDust = (x: number, y: number) => {
    const arr: Particle[] = [];
    for (let i = 0; i < 18; i++) {
      arr.push({
        x: x + (Math.random() - 0.5) * 30,
        y,
        vx: (Math.random() - 0.5) * 3.2,
        vy: -Math.random() * 2.6 - 0.5,
        size: 4 + Math.random() * 6,
        color: "#A89F8F",
        alpha: 0.75,
        kind: "dust",
        rot: 0,
        vrot: 0,
      });
    }
    particlesRef.current = [...particlesRef.current, ...arr];
  };

  const spawnConfetti = () => {
    const colors = ["#B45309", "#16803C", "#2558F5", "#D4A56A"];
    const arr: Particle[] = [];
    for (let i = 0; i < 36; i++) {
      arr.push({
        x: TABLE_EDGE_X + BLOCK_W + (Math.random() - 0.5) * 140,
        y: 55 + Math.random() * 20,
        vx: (Math.random() - 0.5) * 4.5,
        vy: -Math.random() * 3.5 - 1,
        size: 4 + Math.random() * 4,
        color: colors[i % colors.length],
        alpha: 1,
        kind: "confetti",
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.2,
      });
    }
    particlesRef.current = arr;
  };

  const nudgeSelected = useCallback(
    (deltaX: number) => {
      if (simState !== "placing") return;
      setBlocks((prev) =>
        prev.map((b, i) =>
          i === selectedIdx
            ? {
                ...b,
                x: Math.max(
                  BLOCK_W / 2 + 6,
                  Math.min(CANVAS_W - BLOCK_W / 2 - 12, b.x + deltaX)
                ),
              }
            : b
        )
      );
    },
    [selectedIdx, simState]
  );

  // Raccourcis clavier flèches gauche/droite
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (simState !== "placing") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        nudgeSelected(e.shiftKey ? -10 : -2);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        nudgeSelected(e.shiftKey ? 10 : 2);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIdx((i) => Math.min(blocks.length - 1, i + 1));
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [simState, nudgeSelected, blocks.length]);

  // Drag horizontal direct sur le canvas (souris + tactile)
  const getCanvasPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (simState !== "placing") return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    for (let i = renderBlocksRef.current.length - 1; i >= 0; i--) {
      const b = renderBlocksRef.current[i];
      if (
        pt.x >= b.x - BLOCK_W / 2 &&
        pt.x <= b.x + BLOCK_W / 2 &&
        pt.y >= b.y - BLOCK_H / 2 &&
        pt.y <= b.y + BLOCK_H / 2
      ) {
        setSelectedIdx(i);
        draggingIdxRef.current = i;
        dragOffsetXRef.current = pt.x - b.x;
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingIdxRef.current === null || simState !== "placing") return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    const targetIdx = draggingIdxRef.current;
    const nextX = Math.max(
      BLOCK_W / 2 + 6,
      Math.min(CANVAS_W - BLOCK_W / 2 - 12, pt.x - dragOffsetXRef.current)
    );
    setBlocks((prev) =>
      prev.map((b, i) => (i === targetIdx ? { ...b, x: nextX } : b))
    );
  };

  const handlePointerUp = () => {
    draggingIdxRef.current = null;
  };

  const startHoldNudge = (delta: number) => {
    nudgeSelected(delta);
    if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
    holdIntervalRef.current = setInterval(() => nudgeSelected(delta), 40);
  };

  const stopHoldNudge = () => {
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  };

  // Lancement de la simulation physique Matter.js pendant 3 secondes
  const handleLetGo = () => {
    if (simState !== "placing") return;
    setSimState("running");
    setDidFall(false);
    setRoundOverhang(null);
    particlesRef.current = [];

    const engine = Matter.Engine.create({
      gravity: { x: 0, y: 1.35, scale: 0.001 },
      positionIterations: 10,
      velocityIterations: 8,
    });

    // Plateau de table statique
    const tableBody = Matter.Bodies.rectangle(
      TABLE_EDGE_X / 2,
      TABLE_TOP_Y + 25,
      TABLE_EDGE_X,
      50,
      {
        isStatic: true,
        friction: 0.9,
        frictionStatic: 1.0,
        restitution: 0.0,
      }
    );
    Matter.Composite.add(engine.world, tableBody);

    // Blocs dynamiques avec densité proportionnelle à 1, 4, 36
    const bodies = blocks.map((b, idx) => {
      const y = TABLE_TOP_Y - BLOCK_H / 2 - idx * BLOCK_H - 0.5;
      return Matter.Bodies.rectangle(b.x, y, BLOCK_W, BLOCK_H, {
        density: 0.001 * b.weight,
        friction: 0.85,
        frictionStatic: 1.0,
        restitution: 0.02,
        frictionAir: 0.008,
      });
    });
    Matter.Composite.add(engine.world, bodies);

    const startTime = performance.now();
    let fallenTriggered = false;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const remaining = Math.max(0, (SIM_DURATION_MS - elapsed) / 1000);
      setSimTimeLeft(remaining);

      Matter.Engine.update(engine, 1000 / 60);

      let anyFallen = false;
      let maxRightX = TABLE_EDGE_X;

      renderBlocksRef.current = bodies.map((body, idx) => {
        if (body.position.y > TABLE_TOP_Y + 38) {
          anyFallen = true;
          if (!fallenTriggered) {
            fallenTriggered = true;
            setDidFall(true);
            setShakeCanvas(true);
            setTimeout(() => setShakeCanvas(false), 380);
            spawnDust(Math.min(CANVAS_W - 40, Math.max(TABLE_EDGE_X + 10, body.position.x)), TABLE_TOP_Y + 55);
          }
        }
        maxRightX = Math.max(maxRightX, body.bounds.max.x);
        return {
          ...blocks[idx],
          x: body.position.x,
          y: body.position.y,
          angle: body.angle,
        };
      });

      // Update particules
      particlesRef.current = particlesRef.current
        .map((p) => ({
          ...p,
          x: p.x + p.vx,
          y: p.y + p.vy,
          vy: p.vy + (p.kind === "confetti" ? 0.14 : -0.02),
          rot: p.rot + p.vrot,
          alpha: p.alpha - (p.kind === "confetti" ? 0.015 : 0.022),
        }))
        .filter((p) => p.alpha > 0);

      const liveOverhang = anyFallen
        ? 0
        : Math.max(0, (maxRightX - TABLE_EDGE_X) / BLOCK_W);

      drawScene(!anyFallen && liveOverhang >= 1.0, liveOverhang);

      if (elapsed < SIM_DURATION_MS) {
        simRafRef.current = requestAnimationFrame(step);
      } else {
        const finalOverhang = fallenTriggered
          ? 0
          : Math.max(0, Math.round(liveOverhang * 100) / 100);
        setRoundOverhang(finalOverhang);
        setSimState("settled");

        if (!fallenTriggered && finalOverhang >= 1.0) {
          spawnConfetti();
          // Courte boucle d'animation des confettis
          let frames = 0;
          const confettiLoop = () => {
            particlesRef.current = particlesRef.current
              .map((p) => ({
                ...p,
                x: p.x + p.vx,
                y: p.y + p.vy,
                vy: p.vy + 0.15,
                rot: p.rot + p.vrot,
                alpha: p.alpha - 0.016,
              }))
              .filter((p) => p.alpha > 0);
            drawScene(true, finalOverhang);
            frames += 1;
            if (frames < 75 && particlesRef.current.length > 0) {
              simRafRef.current = requestAnimationFrame(confettiLoop);
            }
          };
          simRafRef.current = requestAnimationFrame(confettiLoop);
        }

        const roundPts = Math.min(334, Math.round((finalOverhang / 1.2) * 334));
        const nextResults: RoundDetail[] = [
          ...roundResults,
          {
            label: `Manche ${roundIdx + 1}`,
            score: roundPts,
            won: finalOverhang > 0,
            metric: finalOverhang > 0 ? `+${finalOverhang.toFixed(2)} bloc` : "Chute",
          },
        ];
        setRoundResults(nextResults);
      }
    };

    simRafRef.current = requestAnimationFrame(step);
  };

  const handleNextOrFinish = () => {
    if (roundIdx + 1 < TOTAL_ROUNDS) {
      const next = roundIdx + 1;
      setRoundIdx(next);
      setBlocks(initialBlocksForRound(roundSpecs[next]));
      setSelectedIdx(0);
      setSimState("placing");
      setSimTimeLeft(3.0);
      setRoundOverhang(null);
      setDidFall(false);
      particlesRef.current = [];
    } else {
      const totalOverhang = roundResults.reduce((sum, r) => {
        const match = r.metric?.match(/\+([\d.]+)/);
        return sum + (match ? parseFloat(match[1]) : 0);
      }, 0);
      const normalizedScore = Math.min(
        1000,
        Math.round((totalOverhang / 3.6) * 1000)
      );
      const durationMs = Date.now() - startedAtRef.current;

      onComplete({
        gameId: TABLETOPPLE_CONFIG.id,
        mode,
        seed,
        normalizedScore,
        won: totalOverhang >= 1.5,
        durationMs,
        primaryMetric: `${totalOverhang.toFixed(2)} blocs`,
        sharePattern: roundResults
          .map((r) => (r.won ? "🟫" : "💨"))
          .join(" "),
        answerRevealed: `Total ${totalOverhang.toFixed(2)} longueurs de bloc`,
        rounds: roundResults,
        completedAt: new Date().toISOString(),
      });
    }
  };

  const handleClear = () => {
    if (simState !== "placing") return;
    setBlocks(initialBlocksForRound(roundSpecs[roundIdx]));
    setSelectedIdx(0);
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 text-[#2A251D]">
      {/* Barre supérieure architecte */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-lg border-2 border-[#7C5226] bg-[#FFFDF8] px-3 py-1 font-mono text-xs font-bold text-[#4A2E11]">
            MANCHE {roundIdx + 1}/{TOTAL_ROUNDS}
          </span>
          {playerName ? (
            <span className="rounded-lg border border-[#C4B99E] bg-[#EAE3D2] px-2.5 py-1 text-xs font-semibold text-[#4A4335]">
              Tour de {playerName}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-3 font-mono text-xs font-semibold text-[#5C5343]">
          <span>Bois ×1</span>
          <span>Cuivre ×4</span>
          <span>Fonte ×36</span>
        </div>
      </div>

      {/* Canvas physique Matter.js */}
      <div
        className={`overflow-hidden rounded-2xl border-2 border-[#7C5226] bg-[#F6F2E8] shadow-[0_6px_0_0_#7C5226] ${
          shakeCanvas ? "animate-shake" : ""
        }`}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block aspect-[720/380] w-full touch-none select-none"
        />
      </div>

      {/* Sélecteur de bloc + contrôles fins */}
      <div className="flex flex-col gap-3 rounded-2xl border-2 border-[#C4B99E] bg-[#FFFDF8] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {blocks.map((b, idx) => (
            <button
              key={b.id}
              type="button"
              disabled={simState !== "placing"}
              onClick={() => setSelectedIdx(idx)}
              className={`cursor-pointer rounded-lg border-2 px-2.5 py-1.5 font-mono text-xs font-bold transition-colors disabled:opacity-50 ${
                selectedIdx === idx && simState === "placing"
                  ? "border-[#B45309] bg-[#B45309] text-white"
                  : "border-[#C4B99E] bg-[#F5F1E6] text-[#4A4335] hover:border-[#7C5226]"
              }`}
            >
              #{idx + 1} ({b.label})
            </button>
          ))}
        </div>

        {simState === "placing" ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Déplacer à gauche"
                onPointerDown={() => startHoldNudge(-2)}
                onPointerUp={stopHoldNudge}
                onPointerLeave={stopHoldNudge}
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-[#7C5226] bg-[#F5F1E6] text-[#4A2E11] shadow-[0_2px_0_0_#7C5226] active:translate-y-[1px]"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                aria-label="Déplacer à droite"
                onPointerDown={() => startHoldNudge(2)}
                onPointerUp={stopHoldNudge}
                onPointerLeave={stopHoldNudge}
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-[#7C5226] bg-[#F5F1E6] text-[#4A2E11] shadow-[0_2px_0_0_#7C5226] active:translate-y-[1px]"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleClear}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#C4B99E] bg-[#F5F1E6] px-3 font-display text-xs font-semibold text-[#5C5343] hover:border-[#7C5226]"
            >
              <RotateCcw size={14} />
              <span>Clear</span>
            </button>

            <button
              type="button"
              onClick={handleLetGo}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#4A2E11] bg-[#B45309] px-4 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#78350F] hover:brightness-105 active:translate-y-[2px]"
            >
              <Play size={15} />
              <span>Lâcher</span>
            </button>
          </div>
        ) : simState === "running" ? (
          <div className="font-mono text-sm font-bold text-[#B45309]">
            Test d&apos;équilibre... {simTimeLeft.toFixed(1)}s
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span
              className={`font-mono text-sm font-bold ${
                didFall
                  ? "text-[#C82829]"
                  : (roundOverhang ?? 0) >= 1.0
                    ? "text-[#16803C]"
                    : "text-[#B45309]"
              }`}
            >
              {didFall
                ? "Chute ! 0.00"
                : `Stable : +${(roundOverhang ?? 0).toFixed(2)} bloc`}
            </span>
            <button
              type="button"
              onClick={handleNextOrFinish}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#4A2E11] bg-[#16803C] px-4 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#0F5729] active:translate-y-[2px]"
            >
              <span>
                {roundIdx + 1 < TOTAL_ROUNDS ? "Manche suivante" : "Voir le bilan"}
              </span>
              <ArrowRight size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
