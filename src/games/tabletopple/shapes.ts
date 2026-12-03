export type MaterialKind = "wood" | "copper" | "iron";

export type ShapeKind =
  | "plank"
  | "beam"
  | "copper-block"
  | "iron-ingot"
  | "l-bracket"
  | "u-arch";

export interface PartRect {
  /** Décalage horizontal depuis le centre du bounding box (px) */
  lx: number;
  /** Décalage vertical depuis le centre du bounding box (px) */
  ly: number;
  w: number;
  h: number;
}

export interface PieceSpec {
  id: string;
  shape: ShapeKind;
  name: string;
  material: MaterialKind;
  weight: 1 | 2 | 4 | 6 | 36;
  weightLabel: string;
  width: number;
  height: number;
  parts: PartRect[];
}

export interface MaterialVisual {
  fill: string;
  stroke: string;
  grain: string;
  text: string;
  badgeBg: string;
  materialName: string;
}

export const MATERIAL_STYLES: Record<MaterialKind, MaterialVisual> = {
  wood: {
    fill: "#D4A56A",
    stroke: "#7C5226",
    grain: "#BC884B",
    text: "#4A2E11",
    badgeBg: "#E8C794",
    materialName: "Bois",
  },
  copper: {
    fill: "#C47247",
    stroke: "#6B3419",
    grain: "#D98E64",
    text: "#3D1B0A",
    badgeBg: "#E6A37E",
    materialName: "Cuivre",
  },
  iron: {
    fill: "#4B525E",
    stroke: "#1F232A",
    grain: "#646D7C",
    text: "#F3F4F6",
    badgeBg: "#2E333C",
    materialName: "Fonte",
  },
};

export const SHAPE_TEMPLATES: Record<
  ShapeKind,
  Omit<PieceSpec, "id">
> = {
  plank: {
    shape: "plank",
    name: "Planche",
    material: "wood",
    weight: 1,
    weightLabel: "×1",
    width: 128,
    height: 26,
    parts: [{ lx: 0, ly: 0, w: 128, h: 26 }],
  },
  beam: {
    shape: "beam",
    name: "Poutre longue",
    material: "wood",
    weight: 2,
    weightLabel: "×2",
    width: 164,
    height: 22,
    parts: [{ lx: 0, ly: 0, w: 164, h: 22 }],
  },
  "copper-block": {
    shape: "copper-block",
    name: "Bloc cuivre",
    material: "copper",
    weight: 4,
    weightLabel: "×4",
    width: 92,
    height: 32,
    parts: [{ lx: 0, ly: 0, w: 92, h: 32 }],
  },
  "iron-ingot": {
    shape: "iron-ingot",
    name: "Lingot fonte",
    material: "iron",
    weight: 36,
    weightLabel: "×36",
    width: 68,
    height: 32,
    parts: [{ lx: 0, ly: 0, w: 68, h: 32 }],
  },
  "l-bracket": {
    shape: "l-bracket",
    name: "Équerre en L",
    material: "copper",
    weight: 6,
    weightLabel: "×6",
    width: 112,
    height: 48,
    parts: [
      // Semelle horizontale basse
      { lx: 0, ly: 14, w: 112, h: 20 },
      // Montant vertical gauche
      { lx: -42, ly: -10, w: 28, h: 28 },
    ],
  },
  "u-arch": {
    shape: "u-arch",
    name: "Pont en U",
    material: "wood",
    weight: 4,
    weightLabel: "×4",
    width: 116,
    height: 44,
    parts: [
      // Traverse supérieure
      { lx: 0, ly: -12, w: 116, h: 20 },
      // Pilier gauche
      { lx: -47, ly: 10, w: 22, h: 24 },
      // Pilier droit
      { lx: 47, ly: 10, w: 22, h: 24 },
    ],
  },
};

export function createPieceSpec(id: string, shape: ShapeKind): PieceSpec {
  return {
    id,
    ...SHAPE_TEMPLATES[shape],
  };
}
