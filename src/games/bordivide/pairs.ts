import worldAtlas from "world-atlas/countries-110m.json";
import * as topojson from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, MultiLineString, MultiPolygon, Polygon, Position } from "geojson";

export interface CountryMeta {
  isoNumeric: string; // ID dans world-atlas (3 chiffres zero-padded)
  code: string; // ISO-2
  name: string;
  flagColors: [string, string, string];
  flagDir?: "v" | "h";
}

export interface BorderPair {
  id: string;
  a: CountryMeta;
  b: CountryMeta;
}

const C: Record<string, CountryMeta> = {
  FR: { isoNumeric: "250", code: "FR", name: "France", flagColors: ["#0055A4", "#FFFFFF", "#EF4135"], flagDir: "v" },
  ES: { isoNumeric: "724", code: "ES", name: "Espagne", flagColors: ["#AA151B", "#F1BF00", "#AA151B"], flagDir: "h" },
  IT: { isoNumeric: "380", code: "IT", name: "Italie", flagColors: ["#009246", "#FFFFFF", "#CE2B37"], flagDir: "v" },
  DE: { isoNumeric: "276", code: "DE", name: "Allemagne", flagColors: ["#111111", "#DD0000", "#FFCE00"], flagDir: "h" },
  BE: { isoNumeric: "056", code: "BE", name: "Belgique", flagColors: ["#111111", "#FDDA24", "#EF3340"], flagDir: "v" },
  CH: { isoNumeric: "756", code: "CH", name: "Suisse", flagColors: ["#D52B1E", "#FFFFFF", "#D52B1E"], flagDir: "v" },
  PT: { isoNumeric: "620", code: "PT", name: "Portugal", flagColors: ["#006600", "#FF0000", "#FFCC00"], flagDir: "v" },
  PL: { isoNumeric: "616", code: "PL", name: "Pologne", flagColors: ["#FFFFFF", "#FFFFFF", "#DC143C"], flagDir: "h" },
  AT: { isoNumeric: "040", code: "AT", name: "Autriche", flagColors: ["#ED2939", "#FFFFFF", "#ED2939"], flagDir: "h" },
  NO: { isoNumeric: "578", code: "NO", name: "Norvège", flagColors: ["#BA0C2F", "#00205B", "#BA0C2F"], flagDir: "h" },
  SE: { isoNumeric: "752", code: "SE", name: "Suède", flagColors: ["#006AA7", "#FECC00", "#006AA7"], flagDir: "h" },
  FI: { isoNumeric: "246", code: "FI", name: "Finlande", flagColors: ["#FFFFFF", "#003580", "#FFFFFF"], flagDir: "h" },
  US: { isoNumeric: "840", code: "US", name: "États-Unis", flagColors: ["#B22234", "#FFFFFF", "#3C3B6E"], flagDir: "h" },
  MX: { isoNumeric: "484", code: "MX", name: "Mexique", flagColors: ["#006847", "#FFFFFF", "#CE1126"], flagDir: "v" },
  CA: { isoNumeric: "124", code: "CA", name: "Canada", flagColors: ["#FF0000", "#FFFFFF", "#FF0000"], flagDir: "v" },
  BR: { isoNumeric: "076", code: "BR", name: "Brésil", flagColors: ["#009C3B", "#FFDF00", "#002776"], flagDir: "h" },
  AR: { isoNumeric: "032", code: "AR", name: "Argentine", flagColors: ["#74ACDF", "#FFFFFF", "#74ACDF"], flagDir: "h" },
  CL: { isoNumeric: "152", code: "CL", name: "Chili", flagColors: ["#0039A6", "#FFFFFF", "#D52B1E"], flagDir: "h" },
  PE: { isoNumeric: "604", code: "PE", name: "Pérou", flagColors: ["#D91023", "#FFFFFF", "#D91023"], flagDir: "v" },
  BO: { isoNumeric: "068", code: "BO", name: "Bolivie", flagColors: ["#D52B1E", "#F9E300", "#007934"], flagDir: "h" },
  IN: { isoNumeric: "356", code: "IN", name: "Inde", flagColors: ["#FF9933", "#FFFFFF", "#138808"], flagDir: "h" },
  CN: { isoNumeric: "156", code: "CN", name: "Chine", flagColors: ["#DE2910", "#FFDE00", "#DE2910"], flagDir: "h" },
  PK: { isoNumeric: "586", code: "PK", name: "Pakistan", flagColors: ["#FFFFFF", "#01411C", "#01411C"], flagDir: "v" },
  RU: { isoNumeric: "643", code: "RU", name: "Russie", flagColors: ["#FFFFFF", "#0039A6", "#D52B1E"], flagDir: "h" },
  MN: { isoNumeric: "496", code: "MN", name: "Mongolie", flagColors: ["#DA2032", "#0066B3", "#DA2032"], flagDir: "v" },
  MA: { isoNumeric: "504", code: "MA", name: "Maroc", flagColors: ["#C1272D", "#006233", "#C1272D"], flagDir: "h" },
  DZ: { isoNumeric: "012", code: "DZ", name: "Algérie", flagColors: ["#006233", "#FFFFFF", "#D21034"], flagDir: "v" },
  EG: { isoNumeric: "818", code: "EG", name: "Égypte", flagColors: ["#CE1126", "#FFFFFF", "#111111"], flagDir: "h" },
  SD: { isoNumeric: "729", code: "SD", name: "Soudan", flagColors: ["#D21034", "#FFFFFF", "#007229"], flagDir: "h" },
  TR: { isoNumeric: "792", code: "TR", name: "Turquie", flagColors: ["#E30A17", "#FFFFFF", "#E30A17"], flagDir: "h" },
  IR: { isoNumeric: "364", code: "IR", name: "Iran", flagColors: ["#239F40", "#FFFFFF", "#DA0000"], flagDir: "h" },
};

export const BORDER_PAIRS: BorderPair[] = [
  { id: "fr-es", a: C.FR, b: C.ES },
  { id: "fr-it", a: C.FR, b: C.IT },
  { id: "fr-de", a: C.FR, b: C.DE },
  { id: "fr-ch", a: C.FR, b: C.CH },
  { id: "fr-be", a: C.FR, b: C.BE },
  { id: "es-pt", a: C.ES, b: C.PT },
  { id: "it-ch", a: C.IT, b: C.CH },
  { id: "de-pl", a: C.DE, b: C.PL },
  { id: "de-at", a: C.DE, b: C.AT },
  { id: "no-se", a: C.NO, b: C.SE },
  { id: "se-fi", a: C.SE, b: C.FI },
  { id: "us-mx", a: C.US, b: C.MX },
  { id: "br-ar", a: C.BR, b: C.AR },
  { id: "cl-ar", a: C.CL, b: C.AR },
  { id: "pe-bo", a: C.PE, b: C.BO },
  { id: "in-cn", a: C.IN, b: C.CN },
  { id: "in-pk", a: C.IN, b: C.PK },
  { id: "cn-mn", a: C.CN, b: C.MN },
  { id: "ma-dz", a: C.MA, b: C.DZ },
  { id: "eg-sd", a: C.EG, b: C.SD },
  { id: "tr-ir", a: C.TR, b: C.IR },
];

type WorldTopo = Topology<{
  countries: GeometryCollection<{ name: string }>;
}>;

const TOPO = worldAtlas as unknown as WorldTopo;

function deg2rad(d: number): number {
  return (d * Math.PI) / 180;
}

/** Distance Haversine en km entre deux coordonnées [lon, lat] */
export function haversineKm(a: Position, b: Position): number {
  const R = 6371;
  const dLat = deg2rad(b[1] - a[1]);
  const dLon = deg2rad(b[0] - a[0]);
  const lat1 = deg2rad(a[1]);
  const lat2 = deg2rad(b[1]);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Filtre les polygones d'un pays pour ne garder que ceux proches de la frontière (exclut ex. Guyane pour la France, Alaska/Hawaï pour les USA) */
function filterPolygonsNearBorder(
  feat: Feature<Polygon | MultiPolygon>,
  borderPoints: Position[]
): Feature<MultiPolygon> {
  if (borderPoints.length === 0) {
    const coords =
      feat.geometry.type === "Polygon"
        ? [feat.geometry.coordinates]
        : feat.geometry.coordinates;
    return {
      type: "Feature",
      properties: feat.properties,
      geometry: { type: "MultiPolygon", coordinates: coords },
    };
  }

  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lon, lat] of borderPoints) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  const marginLon = Math.max(12, (maxLon - minLon) * 1.4);
  const marginLat = Math.max(10, (maxLat - minLat) * 1.4);

  const polys =
    feat.geometry.type === "Polygon"
      ? [feat.geometry.coordinates]
      : feat.geometry.coordinates;

  const kept = polys.filter((rings) => {
    const outer = rings[0] ?? [];
    return outer.some(
      ([lon, lat]) =>
        lon >= minLon - marginLon &&
        lon <= maxLon + marginLon &&
        lat >= minLat - marginLat &&
        lat <= maxLat + marginLat
    );
  });

  return {
    type: "Feature",
    properties: feat.properties,
    geometry: {
      type: "MultiPolygon",
      coordinates: kept.length > 0 ? kept : [polys[0]],
    },
  };
}

export interface PairGeometryData {
  featureA: Feature<MultiPolygon>;
  featureB: Feature<MultiPolygon>;
  borderMesh: MultiLineString;
  borderPoints: Position[];
  borderLengthKm: number;
}

export function extractPairGeometry(pair: BorderPair): PairGeometryData {
  const countriesObj = TOPO.objects.countries;
  const geomA = countriesObj.geometries.find(
    (g) => String(g.id).padStart(3, "0") === pair.a.isoNumeric
  );
  const geomB = countriesObj.geometries.find(
    (g) => String(g.id).padStart(3, "0") === pair.b.isoNumeric
  );

  // Extraction de la frontière commune exacte via topojson.mesh
  const borderMesh = topojson.mesh(TOPO, countriesObj, (a, b) => {
    if (a === b) return false;
    const idA = String(a.id).padStart(3, "0");
    const idB = String(b.id).padStart(3, "0");
    return (
      (idA === pair.a.isoNumeric && idB === pair.b.isoNumeric) ||
      (idA === pair.b.isoNumeric && idB === pair.a.isoNumeric)
    );
  });

  // Filtre éventuels segments éloignés (ex: frontière Guyane/Brésil)
  let mainLine = borderMesh.coordinates[0] ?? [];
  for (const line of borderMesh.coordinates) {
    if (line.length > mainLine.length) mainLine = line;
  }

  const borderPoints: Position[] = [];
  let borderLengthKm = 0;
  for (const line of borderMesh.coordinates) {
    // Garde les segments dans la même région que le segment principal
    if (mainLine.length > 0 && line.length > 0) {
      if (haversineKm(mainLine[0], line[0]) > 2200) continue;
    }
    for (let i = 0; i < line.length; i++) {
      borderPoints.push(line[i]);
      if (i > 0) borderLengthKm += haversineKm(line[i - 1], line[i]);
    }
  }

  const rawA = geomA
    ? (topojson.feature(TOPO, geomA) as unknown as Feature<Polygon | MultiPolygon>)
    : ({
        type: "Feature",
        properties: {},
        geometry: { type: "MultiPolygon", coordinates: [] },
      } as Feature<MultiPolygon>);

  const rawB = geomB
    ? (topojson.feature(TOPO, geomB) as unknown as Feature<Polygon | MultiPolygon>)
    : ({
        type: "Feature",
        properties: {},
        geometry: { type: "MultiPolygon", coordinates: [] },
      } as Feature<MultiPolygon>);

  const featureA = filterPolygonsNearBorder(rawA, borderPoints);
  const featureB = filterPolygonsNearBorder(rawB, borderPoints);

  return {
    featureA,
    featureB,
    borderMesh: {
      type: "MultiLineString",
      coordinates: borderMesh.coordinates.filter(
        (line) =>
          line.length > 0 &&
          (mainLine.length === 0 || haversineKm(mainLine[0], line[0]) <= 2200)
      ),
    },
    borderPoints,
    borderLengthKm: Math.max(120, borderLengthKm),
  };
}
