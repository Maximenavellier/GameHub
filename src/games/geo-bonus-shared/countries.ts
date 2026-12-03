import worldAtlas from "world-atlas/countries-110m.json";
import * as topojson from "topojson-client";
import { geoCentroid } from "d3-geo";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from "geojson";

export interface GeoCountry {
  isoNumeric: string; // 3 chiffres zero-padded (world-atlas)
  iso2: string; // 2 lettres minuscules (flagcdn)
  name: string;
  centroid: [number, number]; // [lon, lat]
  feature: Feature<Polygon | MultiPolygon>;
}

const COUNTRY_CATALOG: Array<[string, string, string]> = [
  ["004", "af", "Afghanistan"], ["008", "al", "Albanie"], ["012", "dz", "Algérie"],
  ["024", "ao", "Angola"], ["032", "ar", "Argentine"], ["036", "au", "Australie"],
  ["040", "at", "Autriche"], ["050", "bd", "Bangladesh"], ["056", "be", "Belgique"],
  ["068", "bo", "Bolivie"], ["076", "br", "Brésil"], ["100", "bg", "Bulgarie"],
  ["104", "mm", "Myanmar"], ["116", "kh", "Cambodge"], ["120", "cm", "Cameroun"],
  ["124", "ca", "Canada"], ["144", "lk", "Sri Lanka"], ["152", "cl", "Chili"],
  ["156", "cn", "Chine"], ["170", "co", "Colombie"], ["180", "cd", "RD Congo"],
  ["188", "cr", "Costa Rica"], ["191", "hr", "Croatie"], ["192", "cu", "Cuba"],
  ["203", "cz", "Tchéquie"], ["208", "dk", "Danemark"], ["218", "ec", "Équateur"],
  ["231", "et", "Éthiopie"], ["246", "fi", "Finlande"], ["250", "fr", "France"],
  ["276", "de", "Allemagne"], ["288", "gh", "Ghana"], ["300", "gr", "Grèce"],
  ["320", "gt", "Guatemala"], ["348", "hu", "Hongrie"], ["352", "is", "Islande"],
  ["356", "in", "Inde"], ["360", "id", "Indonésie"], ["364", "ir", "Iran"],
  ["368", "iq", "Irak"], ["372", "ie", "Irlande"], ["376", "il", "Israël"],
  ["380", "it", "Italie"], ["384", "ci", "Côte d'Ivoire"], ["388", "jm", "Jamaïque"],
  ["392", "jp", "Japon"], ["398", "kz", "Kazakhstan"], ["400", "jo", "Jordanie"],
  ["404", "ke", "Kenya"], ["408", "kp", "Corée du Nord"], ["410", "kr", "Corée du Sud"],
  ["414", "kw", "Koweït"], ["434", "ly", "Libye"], ["450", "mg", "Madagascar"],
  ["458", "my", "Malaisie"], ["466", "ml", "Mali"], ["484", "mx", "Mexique"],
  ["496", "mn", "Mongolie"], ["504", "ma", "Maroc"], ["508", "mz", "Mozambique"],
  ["516", "na", "Namibie"], ["524", "np", "Népal"], ["528", "nl", "Pays-Bas"],
  ["554", "nz", "Nouvelle-Zélande"], ["566", "ng", "Nigeria"], ["578", "no", "Norvège"],
  ["586", "pk", "Pakistan"], ["591", "pa", "Panama"], ["600", "py", "Paraguay"],
  ["604", "pe", "Pérou"], ["608", "ph", "Philippines"], ["616", "pl", "Pologne"],
  ["620", "pt", "Portugal"], ["634", "qa", "Qatar"], ["642", "ro", "Roumanie"],
  ["643", "ru", "Russie"], ["682", "sa", "Arabie saoudite"], ["686", "sn", "Sénégal"],
  ["688", "rs", "Serbie"], ["703", "sk", "Slovaquie"], ["704", "vn", "Vietnam"],
  ["705", "si", "Slovénie"], ["710", "za", "Afrique du Sud"], ["716", "zw", "Zimbabwe"],
  ["724", "es", "Espagne"], ["729", "sd", "Soudan"], ["752", "se", "Suède"],
  ["756", "ch", "Suisse"], ["760", "sy", "Syrie"], ["764", "th", "Thaïlande"],
  ["784", "ae", "Émirats arabes unis"], ["788", "tn", "Tunisie"], ["792", "tr", "Turquie"],
  ["800", "ug", "Ouganda"], ["804", "ua", "Ukraine"], ["818", "eg", "Égypte"],
  ["826", "gb", "Royaume-Uni"], ["834", "tz", "Tanzanie"], ["840", "us", "États-Unis"],
  ["858", "uy", "Uruguay"], ["860", "uz", "Ouzbékistan"], ["862", "ve", "Venezuela"],
  ["887", "ye", "Yémen"], ["894", "zm", "Zambie"],
];

type WorldTopo = Topology<{
  countries: GeometryCollection<{ name?: string }>;
}>;

const TOPO = worldAtlas as unknown as WorldTopo;

/** Garde le polygone principal (métropole) pour un centroïde et une silhouette propres */
function keepMainlandPolygon(
  feat: Feature<Polygon | MultiPolygon>
): Feature<Polygon | MultiPolygon> {
  if (feat.geometry.type === "Polygon") return feat;
  const polys = feat.geometry.coordinates;
  if (polys.length <= 1) return feat;

  // Trouve le plus grand polygone par nombre de sommets / aire approximative
  let best = polys[0];
  let bestScore = -1;
  for (const poly of polys) {
    const ring = poly[0] ?? [];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const span = (maxX - minX) * (maxY - minY);
    if (span > bestScore) {
      bestScore = span;
      best = poly;
    }
  }
  return {
    type: "Feature",
    properties: feat.properties,
    geometry: { type: "Polygon", coordinates: best },
  };
}

let cachedCountries: GeoCountry[] | null = null;
let cachedWorldFeatures: FeatureCollection<Polygon | MultiPolygon> | null = null;

export function getWorldFeatures(): FeatureCollection<Polygon | MultiPolygon> {
  if (cachedWorldFeatures) return cachedWorldFeatures;
  const fc = topojson.feature(
    TOPO,
    TOPO.objects.countries
  ) as unknown as FeatureCollection<Polygon | MultiPolygon>;
  cachedWorldFeatures = {
    type: "FeatureCollection",
    features: fc.features.filter(
      (f) => String(f.id ?? "").padStart(3, "0") !== "010"
    ),
  };
  return cachedWorldFeatures;
}

export function getGeoCountries(): GeoCountry[] {
  if (cachedCountries) return cachedCountries;
  const fc = getWorldFeatures();
  const byIso = new Map<string, Feature<Polygon | MultiPolygon>>();
  for (const f of fc.features) {
    const id = String(f.id ?? "").padStart(3, "0");
    byIso.set(id, f);
  }

  const out: GeoCountry[] = [];
  for (const [isoNumeric, iso2, name] of COUNTRY_CATALOG) {
    const raw = byIso.get(isoNumeric);
    if (!raw) continue;
    const mainland = keepMainlandPolygon(raw);
    const cent = geoCentroid(mainland);
    out.push({
      isoNumeric,
      iso2,
      name,
      centroid: [cent[0], cent[1]],
      feature: mainland,
    });
  }
  cachedCountries = out;
  return out;
}

function deg2rad(d: number): number {
  return (d * Math.PI) / 180;
}

export function distanceKm(a: Position, b: Position): number {
  const R = 6371;
  const dLat = deg2rad(b[1] - a[1]);
  const dLon = deg2rad(b[0] - a[0]);
  const lat1 = deg2rad(a[1]);
  const lat2 = deg2rad(b[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
}

/** Cap en degrés (0 = Nord, 90 = Est, 180 = Sud, 270 = Ouest) */
export function bearingDegrees(from: Position, to: Position): number {
  const lat1 = deg2rad(from[1]);
  const lat2 = deg2rad(to[1]);
  const dLon = deg2rad(to[0] - from[0]);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (Math.atan2(y, x) * (180 / Math.PI) + 360) % 360;
}

export function bearingToCardinalFr(deg: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
  return dirs[Math.round(deg / 45) % 8];
}

export function proximityPercent(distKm: number): number {
  return Math.max(0, Math.min(100, Math.round((1 - distKm / 18000) * 100)));
}
