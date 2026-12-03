"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Matter from "matter-js";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  PackageOpen,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { GameProps, RoundDetail } from "@/types/game";
import { createPRNG } from "@/lib/seed";
import { sfx } from "@/lib/sfx";
import { GameContinueBar } from "@/components/play/GameContinueBar";
import { TABLETOPPLE_CONFIG } from "./config";
import {
  createPieceSpec,
  MATERIAL_STYLES,
  type PieceSpec,
  type ShapeKind,
} from "./shapes";

interface PlacedPiece extends PieceSpec {
  x: number;
}

interface StackedPiece extends PlacedPiece {
  y: number;
  unsupported: boolean;
}

interface RenderPiece extends PlacedPiece {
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
const TABLE_EDGE_X = 320;
const TABLE_TOP_Y = 274;
const UNIT_W = 128; // 1.0 sur la règle = 128 px (longueur planche standard)
const SIM_DURATION_MS = 3000;

function generateRoundsForSeed(seed: string, totalRounds: number): PieceSpec[][] {
  const rng = createPRNG(`tabletopple:${seed}`);
  const extraPool: ShapeKind[] = [
    "plank",
    "beam",
    "copper-block",
    "l-bracket",
    "u-arch",
  ];

  return Array.from({ length: totalRounds }, (_, rIdx) => {
    const pieceCount = Math.min(6, 4 + Math.floor((rIdx * 3) / Math.max(1, totalRounds)));
    const shapes: ShapeKind[] = ["iron-ingot"];
    for (let k = 1; k < pieceCount; k++) {
      shapes.push(extraPool[Math.floor(rng() * extraPool.length)]);
    }
    return shapes.map((shape, pIdx) =>
      createPieceSpec(`r${rIdx}-p${pIdx}`, shape)
    );
  });
}

/** Calcule l'empilement vertical exact sans chevauchement pendant le placement */
function computeStackedPositions(placed: PlacedPiece[]): StackedPiece[] {
  const result: StackedPiece[] = [];
  for (let i = 0; i < placed.length; i++) {
    const piece = placed[i];
    const left = piece.x - piece.width / 2;
    const right = piece.x + piece.width / 2;

    let supportTop = TABLE_TOP_Y;
    const hasTableSupport = left < TABLE_EDGE_X - 2;
    let hasBlockSupport = false;

    for (let j = 0; j < i; j++) {
      const below = result[j];
      const bLeft = below.x - below.width / 2;
      const bRight = below.x + below.width / 2;
      const overlapX = Math.min(right, bRight) - Math.max(left, bLeft);
      if (overlapX > 2) {
        const belowTop = below.y - below.height / 2;
        if (belowTop <= supportTop) {
          supportTop = belowTop;
          hasBlockSupport = true;
        }
      }
    }

    result.push({
      ...piece,
      y: supportTop - piece.height / 2,
      unsupported: !hasTableSupport && !hasBlockSupport,
    });
  }
  return result;
}

/** Hit-test précis sur les sous-parties d'une pièce */
function hitsPiece(pt: { x: number; y: number }, p: RenderPiece): boolean {
  return p.parts.some((pr) => {
    const cx = p.x + pr.lx;
    const cy = p.y + pr.ly;
    return (
      pt.x >= cx - pr.w / 2 &&
      pt.x <= cx + pr.w / 2 &&
      pt.y >= cy - pr.h / 2 &&
      pt.y <= cy + pr.h / 2
    );
  });
}

function PiecePreviewSvg({ piece }: { piece: PieceSpec }) {
  const st = MATERIAL_STYLES[piece.material];
  const pad = 6;
  const vbW = piece.width + pad * 2;
  const vbH = piece.height + pad * 2;
  return (
    <svg
      viewBox={`${-vbW / 2} ${-vbH / 2} ${vbW} ${vbH}`}
      className="h-9 w-20 shrink-0"
      aria-hidden="true"
    >
      {piece.parts.map((pr, i) => (
        <rect
          key={i}
          x={pr.lx - pr.w / 2}
          y={pr.ly - pr.h / 2}
          width={pr.w}
          height={pr.h}
          rx={2}
          fill={st.fill}
          stroke={st.stroke}
          strokeWidth={3}
        />
      ))}
    </svg>
  );
}

export function TabletoppleGame({
  seed,
  mode,
  roundCount = 5,
  playerName,
  onComplete,
}: GameProps) {
  const totalRounds = roundCount;
  const roundSpecs = useMemo(
    () => generateRoundsForSeed(seed, totalRounds),
    [seed, totalRounds]
  );

  const [roundIdx, setRoundIdx] = useState(0);
  const [placedBlocks, setPlacedBlocks] = useState<PlacedPiece[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [simState, setSimState] = useState<"placing" | "running" | "settled">(
    "placing"
  );
  const [simTimeLeft, setSimTimeLeft] = useState(3.0);
  const [roundOverhang, setRoundOverhang] = useState<number | null>(null);
  const [didFall, setDidFall] = useState(false);
  const [shakeCanvas, setShakeCanvas] = useState(false);
  const [roundResults, setRoundResults] = useState<RoundDetail[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderBlocksRef = useRef<RenderPiece[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const draggingIdRef = useRef<string | null>(null);
  const dragOffsetXRef = useRef<number>(0);
  const draggedTrayIdRef = useRef<string | null>(null);
  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const simRafRef = useRef<number>(0);
  const startedAtRef = useRef<number>(Date.now());

  const currentRoundSpecs = useMemo(
    () => roundSpecs[roundIdx] ?? [],
    [roundSpecs, roundIdx]
  );

  const trayPieces = useMemo(() => {
    const placedIds = new Set(placedBlocks.map((b) => b.id));
    return currentRoundSpecs.filter((s) => !placedIds.has(s.id));
  }, [currentRoundSpecs, placedBlocks]);

  const stackedBlocks = useMemo(
    () => computeStackedPositions(placedBlocks),
    [placedBlocks]
  );

  const selectedIndex = useMemo(
    () => placedBlocks.findIndex((b) => b.id === selectedId),
    [placedBlocks, selectedId]
  );

  // Reset complet si la seed change
  useEffect(() => {
    cancelAnimationFrame(simRafRef.current);
    setRoundIdx(0);
    setPlacedBlocks([]);
    setSelectedId(null);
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
    renderBlocksRef.current = stackedBlocks.map((b) => ({
      ...b,
      angle: 0,
    }));
  }, [stackedBlocks, simState]);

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

      // 2. Ligne verticale pointillée au bord de table (0.0) & repère 1.0
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "#B45309AA";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(TABLE_EDGE_X, 22);
      ctx.lineTo(TABLE_EDGE_X, TABLE_TOP_Y);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#78350F";
      ctx.font = "700 10px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText("0.0", TABLE_EDGE_X, 14);

      const oneX = TABLE_EDGE_X + UNIT_W;
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = highlightRuler ? "#16803C" : "#16803C66";
      ctx.lineWidth = highlightRuler ? 2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(oneX, 22);
      ctx.lineTo(oneX, TABLE_TOP_Y);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#16803C";
      ctx.fillText("1.0", oneX, 14);

      // 3. Table d'atelier (plateau acier brossé + structure bois)
      ctx.fillStyle = "#8C5A2B";
      ctx.fillRect(0, TABLE_TOP_Y + 14, TABLE_EDGE_X - 6, CANVAS_H - TABLE_TOP_Y - 14);
      ctx.fillStyle = "#6E441E";
      ctx.fillRect(TABLE_EDGE_X - 24, TABLE_TOP_Y + 14, 18, CANVAS_H - TABLE_TOP_Y - 14);

      const steelGrad = ctx.createLinearGradient(0, TABLE_TOP_Y, 0, TABLE_TOP_Y + 14);
      steelGrad.addColorStop(0, "#B8BFC9");
      steelGrad.addColorStop(0.5, "#8E96A3");
      steelGrad.addColorStop(1, "#69717D");
      ctx.fillStyle = steelGrad;
      ctx.fillRect(0, TABLE_TOP_Y, TABLE_EDGE_X, 14);
      ctx.strokeStyle = "#333842";
      ctx.lineWidth = 2;
      ctx.strokeRect(-2, TABLE_TOP_Y, TABLE_EDGE_X + 2, 14);

      // 4. Règle graduée AU RAS DU PLATEAU DE TABLE (y = TABLE_TOP_Y), de 0.0 à 2.5
      const rulerY = TABLE_TOP_Y;
      const rulerH = 26;
      const rulerW = CANVAS_W - TABLE_EDGE_X - 10;
      ctx.fillStyle = highlightRuler ? "#FEF3C7" : "#EFE9D8";
      ctx.fillRect(TABLE_EDGE_X, rulerY, rulerW, rulerH);
      ctx.strokeStyle = highlightRuler ? "#D97706" : "#A69878";
      ctx.lineWidth = highlightRuler ? 2 : 1.5;
      ctx.strokeRect(TABLE_EDGE_X, rulerY, rulerW, rulerH);

      ctx.font = "700 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      for (let u = 0; u <= 2.51; u += 0.25) {
        const gx = TABLE_EDGE_X + u * UNIT_W;
        if (gx > CANVAS_W - 14) break;
        const isMajor = Math.abs(u % 0.5) < 0.01;
        const isOne = Math.abs(u - 1.0) < 0.01;
        ctx.strokeStyle = isOne
          ? "#16803C"
          : highlightRuler
            ? "#B45309"
            : "#6B5F47";
        ctx.lineWidth = isMajor ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(gx, rulerY);
        ctx.lineTo(gx, rulerY + (isMajor ? 11 : 6));
        ctx.stroke();

        if (isMajor) {
          ctx.fillStyle = isOne ? "#16803C" : "#3E372B";
          ctx.fillText(u.toFixed(1), gx, rulerY + rulerH - 2);
        }
      }

      // Repère triangle orange/vert sous la règle pour le dépassement courant
      if (liveOverhang > 0) {
        const markerX = Math.min(
          CANVAS_W - 14,
          TABLE_EDGE_X + liveOverhang * UNIT_W
        );
        ctx.fillStyle = highlightRuler ? "#16803C" : "#B45309";
        ctx.beginPath();
        ctx.moveTo(markerX, rulerY + rulerH + 2);
        ctx.lineTo(markerX - 6, rulerY + rulerH + 11);
        ctx.lineTo(markerX + 6, rulerY + rulerH + 11);
        ctx.closePath();
        ctx.fill();

        ctx.font = "700 11px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(`+${liveOverhang.toFixed(2)}`, markerX, rulerY + rulerH + 14);
      }

      // Indication si la scène est vide pendant le placement
      if (renderBlocksRef.current.length === 0 && simState === "placing") {
        ctx.fillStyle = "#8C8270";
        ctx.font = "600 13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(
          "Cliquez ou glissez des pièces depuis le bac ci-dessous",
          TABLE_EDGE_X * 0.55,
          TABLE_TOP_Y - 64
        );
      }

      // 5. Pièces posées (planches, poutres, blocs cuivre, lingots fonte, L, U)
      renderBlocksRef.current.forEach((b) => {
        const st = MATERIAL_STYLES[b.material];
        const isSelected = simState === "placing" && b.id === selectedId;

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);

        // Dessine chaque partie géométrique de la pièce
        for (const pr of b.parts) {
          ctx.fillStyle = st.fill;
          ctx.fillRect(pr.lx - pr.w / 2, pr.ly - pr.h / 2, pr.w, pr.h);

          // Veines / stries subtiles
          ctx.strokeStyle = st.grain;
          ctx.lineWidth = 1;
          for (let ly = -pr.h / 2 + 6; ly < pr.h / 2 - 3; ly += 6) {
            ctx.beginPath();
            ctx.moveTo(pr.lx - pr.w / 2 + 5, pr.ly + ly);
            ctx.lineTo(pr.lx + pr.w / 2 - 5, pr.ly + ly);
            ctx.stroke();
          }

          ctx.strokeStyle = isSelected ? "#F59E0B" : st.stroke;
          ctx.lineWidth = isSelected ? 3 : 2;
          ctx.strokeRect(pr.lx - pr.w / 2, pr.ly - pr.h / 2, pr.w, pr.h);
        }

        // Badge masse gravé sur la partie principale (part 0)
        const main = b.parts[0];
        ctx.fillStyle = st.badgeBg;
        ctx.fillRect(main.lx - 18, main.ly - 8, 36, 16);
        ctx.strokeStyle = st.stroke;
        ctx.lineWidth = 1;
        ctx.strokeRect(main.lx - 18, main.ly - 8, 36, 16);

        ctx.fillStyle = st.text;
        ctx.font = "700 10px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(b.weightLabel, main.lx, main.ly + 0.5);

        ctx.restore();
      });

      // Alerte visuelle douce si une pièce est placée sans appui en dessous
      if (simState === "placing") {
        for (const sb of stackedBlocks) {
          if (sb.unsupported) {
            ctx.save();
            ctx.strokeStyle = "#DC2626AA";
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(sb.x - sb.width / 2, TABLE_TOP_Y - 2);
            ctx.lineTo(sb.x + sb.width / 2, TABLE_TOP_Y - 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 6. Particules (poussière ou confettis)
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
    [selectedId, simState, stackedBlocks]
  );

  // Redessin réactif pendant le placement
  useEffect(() => {
    if (simState !== "placing") return;
    const maxRight = stackedBlocks.reduce(
      (max, b) => Math.max(max, b.x + b.width / 2),
      TABLE_EDGE_X
    );
    const previewOverhang = Math.max(0, (maxRight - TABLE_EDGE_X) / UNIT_W);
    drawScene(false, previewOverhang);
  }, [stackedBlocks, selectedId, simState, drawScene]);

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
        x: TABLE_EDGE_X + UNIT_W + (Math.random() - 0.5) * 140,
        y: 80 + Math.random() * 30,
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

  const clampPieceX = (x: number, pieceWidth: number) =>
    Math.max(
      pieceWidth / 2 + 8,
      Math.min(CANVAS_W - pieceWidth / 2 - 12, x)
    );

  const nudgeSelected = useCallback(
    (deltaX: number) => {
      if (simState !== "placing" || !selectedId) return;
      setPlacedBlocks((prev) =>
        prev.map((b) =>
          b.id === selectedId
            ? { ...b, x: clampPieceX(b.x + deltaX, b.width) }
            : b
        )
      );
    },
    [simState, selectedId]
  );

  // Contrôles clavier flèches pendant le placement
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (simState !== "placing") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        nudgeSelected(e.shiftKey ? -10 : -2);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        nudgeSelected(e.shiftKey ? 10 : 2);
      } else if (e.key === "ArrowUp" && placedBlocks.length > 0) {
        e.preventDefault();
        const idx = selectedIndex === -1 ? 0 : selectedIndex;
        const nextIdx = Math.min(placedBlocks.length - 1, idx + 1);
        setSelectedId(placedBlocks[nextIdx].id);
      } else if (e.key === "ArrowDown" && placedBlocks.length > 0) {
        e.preventDefault();
        const idx = selectedIndex === -1 ? 0 : selectedIndex;
        const nextIdx = Math.max(0, idx - 1);
        setSelectedId(placedBlocks[nextIdx].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [simState, nudgeSelected, placedBlocks, selectedIndex]);

  const addPieceFromTray = (spec: PieceSpec, customX?: number) => {
    if (simState !== "placing") return;
    sfx.playDrop();
    const defaultX = clampPieceX(
      customX ?? Math.max(110, TABLE_EDGE_X - spec.width * 0.42),
      spec.width
    );
    const nextPiece: PlacedPiece = { ...spec, x: defaultX };
    setPlacedBlocks((prev) => [...prev, nextPiece]);
    setSelectedId(spec.id);
  };

  const removeSelectedToTray = () => {
    if (simState !== "placing" || !selectedId) return;
    sfx.playPop();
    setPlacedBlocks((prev) => {
      const filtered = prev.filter((b) => b.id !== selectedId);
      setSelectedId(filtered.length > 0 ? filtered[filtered.length - 1].id : null);
      return filtered;
    });
  };

  const moveSelectedOrder = (dir: 1 | -1) => {
    if (simState !== "placing" || selectedIndex === -1) return;
    const target = selectedIndex + dir;
    if (target < 0 || target >= placedBlocks.length) return;
    sfx.playPop();
    setPlacedBlocks((prev) => {
      const next = [...prev];
      const [item] = next.splice(selectedIndex, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleEmptyTable = () => {
    if (simState !== "placing" || placedBlocks.length === 0) return;
    sfx.playPop();
    setPlacedBlocks([]);
    setSelectedId(null);
  };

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
      if (hitsPiece(pt, b)) {
        setSelectedId(b.id);
        draggingIdRef.current = b.id;
        dragOffsetXRef.current = pt.x - b.x;
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingIdRef.current || simState !== "placing") return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    const id = draggingIdRef.current;
    setPlacedBlocks((prev) =>
      prev.map((b) =>
        b.id === id
          ? { ...b, x: clampPieceX(pt.x - dragOffsetXRef.current, b.width) }
          : b
      )
    );
  };

  const handlePointerUp = () => {
    draggingIdRef.current = null;
  };

  const handleCanvasDrop = (e: React.DragEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (simState !== "placing") return;
    const trayId = e.dataTransfer.getData("text/plain") || draggedTrayIdRef.current;
    draggedTrayIdRef.current = null;
    if (!trayId) return;
    const spec = trayPieces.find((p) => p.id === trayId);
    if (!spec) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    addPieceFromTray(spec, pt.x);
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

  // Simulation physique Matter.js pendant 3 secondes
  const handleLetGo = () => {
    if (simState !== "placing" || stackedBlocks.length === 0) return;
    setSimState("running");
    setDidFall(false);
    setRoundOverhang(null);
    particlesRef.current = [];

    const engine = Matter.Engine.create({
      gravity: { x: 0, y: 1.35, scale: 0.001 },
      positionIterations: 12,
      velocityIterations: 10,
    });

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

    const physicsPieces = stackedBlocks.map((b, idx) => {
      const spawnY = b.y - idx * 0.4;
      const bodyOpts: Matter.IChamferableBodyDefinition = {
        density: 0.001 * b.weight,
        friction: 0.85,
        frictionStatic: 1.0,
        restitution: 0.01,
        frictionAir: 0.008,
      };

      let body: Matter.Body;
      if (b.parts.length === 1) {
        const pr = b.parts[0];
        body = Matter.Bodies.rectangle(
          b.x + pr.lx,
          spawnY + pr.ly,
          pr.w,
          pr.h,
          bodyOpts
        );
      } else {
        const subBodies = b.parts.map((pr) =>
          Matter.Bodies.rectangle(
            b.x + pr.lx,
            spawnY + pr.ly,
            pr.w,
            pr.h,
            bodyOpts
          )
        );
        body = Matter.Body.create({
          parts: subBodies,
          friction: 0.85,
          frictionStatic: 1.0,
          restitution: 0.01,
          frictionAir: 0.008,
        });
      }

      // Décalage fixe entre le centre de masse Matter.js et le centre visuel du bounding box
      const bboxOffsetX = b.x - body.position.x;
      const bboxOffsetY = spawnY - body.position.y;
      return { spec: b, body, bboxOffsetX, bboxOffsetY };
    });

    Matter.Composite.add(
      engine.world,
      physicsPieces.map((p) => p.body)
    );

    const startTime = performance.now();
    let fallenTriggered = false;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const remaining = Math.max(0, (SIM_DURATION_MS - elapsed) / 1000);
      setSimTimeLeft(remaining);

      Matter.Engine.update(engine, 1000 / 60);

      let anyFallen = false;
      let maxRightX = TABLE_EDGE_X;

      renderBlocksRef.current = physicsPieces.map(
        ({ spec, body, bboxOffsetX, bboxOffsetY }) => {
          if (body.position.y > TABLE_TOP_Y + 38) {
            anyFallen = true;
            if (!fallenTriggered) {
              fallenTriggered = true;
              setDidFall(true);
              setShakeCanvas(true);
              sfx.playThud();
              setTimeout(() => setShakeCanvas(false), 380);
              spawnDust(
                Math.min(
                  CANVAS_W - 40,
                  Math.max(TABLE_EDGE_X + 10, body.position.x)
                ),
                TABLE_TOP_Y + 55
              );
            }
          }
          maxRightX = Math.max(maxRightX, body.bounds.max.x);
          const cos = Math.cos(body.angle);
          const sin = Math.sin(body.angle);
          return {
            ...spec,
            x: body.position.x + cos * bboxOffsetX - sin * bboxOffsetY,
            y: body.position.y + sin * bboxOffsetX + cos * bboxOffsetY,
            angle: body.angle,
          };
        }
      );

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
        : Math.max(0, (maxRightX - TABLE_EDGE_X) / UNIT_W);

      drawScene(!anyFallen && liveOverhang >= 1.0, liveOverhang);

      if (elapsed < SIM_DURATION_MS) {
        simRafRef.current = requestAnimationFrame(step);
      } else {
        const finalOverhang = fallenTriggered
          ? 0
          : Math.max(0, Math.round(liveOverhang * 100) / 100);
        setRoundOverhang(finalOverhang);
        setSimState("settled");

        if (!fallenTriggered) {
          if (finalOverhang >= 0.85) {
            sfx.playSuccess();
          } else {
            sfx.playPop();
          }
        }

        if (!fallenTriggered && finalOverhang >= 1.0) {
          spawnConfetti();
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

        const maxPerRound = Math.round(1000 / totalRounds);
        const roundPts = Math.min(
          maxPerRound,
          Math.round((finalOverhang / 1.2) * maxPerRound)
        );
        setRoundResults((prev) => [
          ...prev,
          {
            label: `Manche ${roundIdx + 1}`,
            score: roundPts,
            won: finalOverhang > 0,
            metric:
              finalOverhang > 0 ? `+${finalOverhang.toFixed(2)} bloc` : "Chute",
          },
        ]);
      }
    };

    simRafRef.current = requestAnimationFrame(step);
  };

  const handleNextOrFinish = () => {
    if (roundIdx + 1 < totalRounds) {
      const next = roundIdx + 1;
      setRoundIdx(next);
      setPlacedBlocks([]);
      setSelectedId(null);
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
        Math.round((totalOverhang / (totalRounds * 1.2)) * 1000)
      );
      const durationMs = Date.now() - startedAtRef.current;

      onComplete({
        gameId: TABLETOPPLE_CONFIG.id,
        mode,
        seed,
        normalizedScore,
        won: totalOverhang >= totalRounds * 0.5,
        durationMs,
        primaryMetric: `${totalOverhang.toFixed(2)} blocs`,
        sharePattern: roundResults
          .map((r) => (r.won ? "🟫" : "💨"))
          .join(" "),
        answerRevealed: `Total ${totalOverhang.toFixed(2)} longueurs de bloc`,
        rounds: roundResults,
        roundCount: totalRounds,
        completedAt: new Date().toISOString(),
      });
    }
  };

  const selectedPiece =
    selectedIndex !== -1 ? placedBlocks[selectedIndex] : null;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 text-[#2A251D]">
      {/* Barre supérieure architecte */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-lg border-2 border-[#7C5226] bg-[#FFFDF8] px-3 py-1 font-mono text-xs font-bold text-[#4A2E11]">
            MANCHE {roundIdx + 1}/{totalRounds}
          </span>
          {playerName ? (
            <span className="rounded-lg border border-[#C4B99E] bg-[#EAE3D2] px-2.5 py-1 text-xs font-semibold text-[#4A4335]">
              Tour de {playerName}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-3 font-mono text-xs font-semibold text-[#5C5343]">
          <span>Bois ×1–×2</span>
          <span>Cuivre ×4–×6</span>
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
          onDragOver={(e) => {
            if (simState === "placing") e.preventDefault();
          }}
          onDrop={handleCanvasDrop}
          className="block aspect-[720/380] w-full touch-none select-none"
        />
      </div>

      {/* Contrôles d'édition & simulation */}
      {simState === "running" ? (
        <div className="rounded-2xl border-2 border-[#C4B99E] bg-[#FFFDF8] p-4 text-center font-mono text-sm font-bold text-[#B45309]">
          Test d&apos;équilibre en cours... {simTimeLeft.toFixed(1)}s
        </div>
      ) : simState === "settled" ? (
        <GameContinueBar
          label={
            roundIdx + 1 < totalRounds
              ? "Manche suivante"
              : "Voir le score final"
          }
          summary={
            didFall
              ? "Chute ! Le montage a basculé (0.00 bloc)"
              : `Équilibre validé : +${(roundOverhang ?? 0).toFixed(2)} bloc${(roundOverhang ?? 0) >= 1 ? " !" : ""}`
          }
          subtext={
            didFall
              ? "Placez les pièces les plus lourdes en contrepoids sur la table."
              : "La règle au ras du plateau mesure l'avancée la plus à droite."
          }
          tone="light"
          onContinue={handleNextOrFinish}
        />
      ) : (
        <div className="space-y-3 rounded-2xl border-2 border-[#C4B99E] bg-[#FFFDF8] p-4">
          {/* Outils pièce sélectionnée + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedPiece ? (
                <>
                  <span className="mr-1 rounded-md border border-[#C4B99E] bg-[#F5F1E6] px-2.5 py-1 font-mono text-xs font-bold text-[#4A2E11]">
                    {selectedPiece.name} ({selectedPiece.weightLabel})
                  </span>
                  <button
                    type="button"
                    aria-label="Déplacer à gauche"
                    onPointerDown={() => startHoldNudge(-2)}
                    onPointerUp={stopHoldNudge}
                    onPointerLeave={stopHoldNudge}
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-[#7C5226] bg-[#F5F1E6] text-[#4A2E11] shadow-[0_2px_0_0_#7C5226] active:translate-y-[1px]"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="Déplacer à droite"
                    onPointerDown={() => startHoldNudge(2)}
                    onPointerUp={stopHoldNudge}
                    onPointerLeave={stopHoldNudge}
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-[#7C5226] bg-[#F5F1E6] text-[#4A2E11] shadow-[0_2px_0_0_#7C5226] active:translate-y-[1px]"
                  >
                    <ChevronRight size={16} />
                  </button>
                  <button
                    type="button"
                    title="Monter dans l'empilement"
                    disabled={selectedIndex >= placedBlocks.length - 1}
                    onClick={() => moveSelectedOrder(1)}
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-[#C4B99E] bg-[#F5F1E6] text-[#4A2E11] hover:border-[#7C5226] disabled:opacity-35"
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    title="Descendre dans l'empilement"
                    disabled={selectedIndex <= 0}
                    onClick={() => moveSelectedOrder(-1)}
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-[#C4B99E] bg-[#F5F1E6] text-[#4A2E11] hover:border-[#7C5226] disabled:opacity-35"
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={removeSelectedToTray}
                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border-2 border-[#C4B99E] bg-[#F5F1E6] px-2.5 font-display text-xs font-semibold text-[#5C5343] hover:border-[#C82829] hover:text-[#C82829]"
                  >
                    <Trash2 size={13} />
                    <span>Retirer</span>
                  </button>
                </>
              ) : (
                <span className="text-xs font-medium text-[#5C5343]">
                  Sélectionnez une pièce du bac pour la poser sur la table.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={placedBlocks.length === 0}
                onClick={handleEmptyTable}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#C4B99E] bg-[#F5F1E6] px-3 font-display text-xs font-semibold text-[#5C5343] hover:border-[#7C5226] disabled:opacity-45"
              >
                <RotateCcw size={14} />
                <span>Vider</span>
              </button>

              <button
                type="button"
                disabled={placedBlocks.length === 0}
                onClick={handleLetGo}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#4A2E11] bg-[#B45309] px-4 font-display text-sm font-bold text-white shadow-[0_3px_0_0_#78350F] hover:brightness-105 active:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Play size={15} />
                <span>Lâcher</span>
              </button>
            </div>
          </div>

          {/* Bac de réserve en bas */}
          <div className="border-t-2 border-dashed border-[#DFD7C4] pt-3">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#5C5343]">
              <span className="inline-flex items-center gap-1.5">
                <PackageOpen size={14} className="text-[#7C5226]" />
                Bac de réserve ({trayPieces.length} pièce
                {trayPieces.length > 1 ? "s" : ""} disponible
                {trayPieces.length > 1 ? "s" : ""})
              </span>
              <span className="font-mono text-[11px] text-[#7A705C]">
                Clic ou glisser-déposer • Ordre libre
              </span>
            </div>

            {trayPieces.length === 0 ? (
              <p className="rounded-xl border border-[#E5DEC9] bg-[#F9F6EE] px-3 py-2 text-center font-mono text-xs text-[#6B5F47]">
                Toutes les pièces de la manche sont posées sur la table.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {trayPieces.map((piece) => (
                  <button
                    key={piece.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      draggedTrayIdRef.current = piece.id;
                      e.dataTransfer.setData("text/plain", piece.id);
                    }}
                    onClick={() => addPieceFromTray(piece)}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border-2 border-[#C4B99E] bg-[#F5F1E6] px-2.5 py-1.5 text-left transition-colors hover:border-[#7C5226] hover:bg-white active:scale-[0.98]"
                  >
                    <PiecePreviewSvg piece={piece} />
                    <div>
                      <span className="block font-display text-xs font-bold text-[#2A251D]">
                        {piece.name}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#7C5226]">
                        {MATERIAL_STYLES[piece.material].materialName} •{" "}
                        {piece.weightLabel}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
