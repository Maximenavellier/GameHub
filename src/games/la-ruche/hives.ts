import { CLASSIQUE_VALID_SET } from "@/games/wordle-fr/words";

export interface HivePuzzle {
  id: string;
  center: string;
  outer: [string, string, string, string, string, string];
  /** Mots français additionnels (4 lettres et 6+ lettres + pangrammes) valides pour cette ruche */
  extraWords: string[];
}

/**
 * 12 ruches françaises riches en mots (chacune contient au moins un pangramme
 * et est automatiquement enrichie par tous les mots compatibles de CLASSIQUE_VALID_SET).
 */
export const HIVE_PUZZLES: HivePuzzle[] = [
  {
    id: "ruche-parlent",
    center: "A",
    outer: ["P", "R", "L", "E", "N", "T"],
    extraWords: [
      "PLANTER", "PARLENT", "PARTENT", "PLATANE", "PLANETE", "PARENTAL", "PALETTE",
      "PATENTE", "PRALINE", "PANTERA", "RAPPEL", "RAPPELER", "PARLER", "PARTIR",
      "PLAN", "PLAT", "PART", "PALE", "PATE", "PARE", "RALE", "RARE", "RATE",
      "TARE", "TART", "TAPE", "NAPE", "LAME", "LANE", "PAPA", "TATA", "NANA",
      "APART", "APPEL", "ARETE", "ATELIER", "APLAT", "ALARME", "ARBRE",
      "PARANT", "TARTARE", "PANTALON", "APPARENT", "PALAIS", "PANNE", "PATTE",
      "PLANTE", "PLANET", "PARATE", "RATERA", "TAPERA", "PARERA", "PARLA",
    ],
  },
  {
    id: "ruche-cantine",
    center: "I",
    outer: ["C", "A", "N", "T", "E", "S"],
    extraWords: [
      "CANTINES", "CINEASTE", "ANCIEN", "ANCIENNE", "INSISTE", "INCITE", "INSECTE",
      "CITE", "CIRE", "CINE", "SCIE", "SITE", "SAIN", "SAINE", "SAINT", "SAINTE",
      "TIEN", "TIENS", "TINT", "NINA", "NIES", "NICE", "TICS", "ACTE", "ANIS",
      "AINSI", "AISANCE", "ATTIC", "CASSIS", "CANIN", "CANINE", "CENSI", "CESSE",
      "CINTRE", "CITANT", "INCA", "INNE", "INSTANT", "INTACT", "INTENSE", "ISBA",
      "NAIT", "NAISSANCE", "NANTIS", "SANTAI", "SCIENT", "SEIN", "SEINS", "SENS",
      "SIEN", "SIENNE", "SIESTE", "SITA", "TACT", "TAIN", "TAIS", "TANTINE",
      "TINTIN", "TISSAGE", "TISSA", "TISSE", "TITAN", "TITANE", "TITANS",
    ],
  },
  {
    id: "ruche-marches",
    center: "R",
    outer: ["M", "A", "C", "H", "E", "S"],
    extraWords: [
      "MARCHES", "CHARMES", "MARCHER", "CHARMER", "CRAMERS", "RACHATS", "RAMEURS",
      "MARE", "MARS", "RAME", "RARE", "RASE", "RASH", "CARS", "CERF", "CHER",
      "CHERE", "CRAM", "CRAME", "CRASH", "CREME", "ARME", "ARMES", "ARMER",
      "ARCHE", "ARCHES", "ARCS", "ARES", "ARRETS", "CARRE", "CARRES", "CARTE",
      "CHAR", "CHARS", "CHARME", "CHASSE", "CHASSER", "CRASSE", "ECRAN", "ECRASER",
      "ERRER", "HERSE", "MACHER", "MARC", "MARCHE", "MAREES", "MARES", "MARRE",
      "MERE", "MERES", "RACE", "RACES", "RAMEE", "RAMER", "RAMES", "RASER",
      "RASSURE", "RECHAUF", "SABLE", "SACRE", "SACRER", "SEREIN", "SERRE", "SERRER",
    ],
  },
  {
    id: "ruche-solaire",
    center: "O",
    outer: ["S", "L", "A", "I", "R", "E"],
    extraWords: [
      "SOLAIRE", "SOLAIRES", "ORALE", "ORALES", "OSERA", "OSERAI", "OSER",
      "SOLEIL", "SOLO", "SOIR", "SOIRS", "SOIE", "SOIES", "SORE", "SORT",
      "LORE", "LORS", "LOIR", "LOIRS", "LOIS", "LOISIR", "LOISIRS", "OREE",
      "ORES", "ORLE", "OSER", "OSES", "OSSO", "ROIS", "ROLE", "ROLES",
      "ROSE", "ROSES", "ROSER", "ROSIER", "ROSIERS", "ROSSA", "ROSSE", "SALAISON",
      "SALOIR", "SALOIRS", "SERAI", "SOLIDE", "SOUL", "SOULE", "AERO", "AIOLI",
      "ALORS", "AROME", "AROS", "ESSOR", "ISOLA", "ISOLER", "ISOLOIR", "LAOS",
      "LIOR", "LOIRE", "OISE", "OISEAU", "OLIVE", "ORAGE", "ORATOR", "OREILLE",
    ],
  },
  {
    id: "ruche-lumiere",
    center: "U",
    outer: ["L", "M", "I", "E", "R", "S"],
    extraWords: [
      "LUMIERE", "LUMIERES", "MULE", "MULES", "MURE", "MURES", "MURS", "MUSE",
      "MUSES", "MUSER", "RUSE", "RUSES", "RUSER", "RUES", "RUMEUR", "RUMEURS",
      "SURE", "SURES", "SURS", "USURE", "USER", "USUEL", "LUIRE", "LUIS",
      "LUIT", "LUMS", "LURE", "MUEE", "MUER", "MUES", "MUET", "MUGIR",
      "MULET", "MULL", "MURER", "MURIR", "MUSEE", "MUSEES", "MUSELER", "MUSLI",
      "REEL", "RELIURE", "RELIURES", "REMUER", "REMUES", "REUNIR", "REUNIS",
      "RUER", "RUGIR", "RUINE", "RUINER", "RUISSEAU", "SEUL", "SEULE", "SEULES",
      "SEULS", "SEUM", "SUER", "SUEUR", "SUEURS", "SUIVRE", "SURIR", "URNE",
    ],
  },
  {
    id: "ruche-grandes",
    center: "D",
    outer: ["G", "R", "A", "N", "E", "S"],
    extraWords: [
      "GRANDES", "GARDENS", "DANGERS", "DRAGES", "DANSER", "DANSES", "DANSE",
      "DARE", "DARD", "DARDS", "DATE", "DENS", "DERA", "DES", "DRAG",
      "DRAGEE", "DRAGEES", "DRAGUER", "DRAME", "DRAP", "GADE", "GARDE", "GARDER",
      "GARDES", "GRADE", "GRADES", "GRAND", "GRANDE", "GRANDS", "GRENADE",
      "GRENADES", "NAGE", "NAGER", "NARD", "RADE", "RADES", "RADAR", "RAGE",
      "RAND", "RANG", "RANGER", "READ", "REDE", "REDAN", "REND", "RENDRE",
      "RENDS", "SADE", "SAND", "SARD", "SARDANE", "SEDA", "SEDAN", "SODA",
      "ADAGE", "ADAGES", "ADEN", "AIDE", "AIDER", "ANDE", "ANDES", "ARDEUR",
    ],
  },
  {
    id: "ruche-montagne",
    center: "G",
    outer: ["M", "O", "N", "T", "A", "E"],
    extraWords: [
      "MONTAGNE", "MONTAGE", "MAGNETO", "GANT", "GANTS", "GAGE", "GAGER", "GAGES",
      "GAME", "GAMME", "GANG", "GATE", "GATER", "GEANT", "GEANTE", "GEMA",
      "GENE", "GENER", "GENT", "GOGO", "GONG", "GOTA", "AGATE", "AGEE",
      "AGENT", "AGNA", "AMEN", "ANGE", "ANGON", "EGA", "EGAL", "EGALE",
      "ENGAGE", "ENGAGEMENT", "ETAGE", "ETANG", "GAMIN", "GAMMA", "GANGA",
      "GANGUE", "GANTAGE", "GARAGE", "GATEAU", "GENOME", "GENT", "GNOME",
      "GOMME", "GOMMAGE", "GONA", "GONG", "MAGMA", "MAGNAT", "MAGOT", "MAGE",
      "MAGES", "MANGA", "MANGE", "MANGER", "MANT", "MEGA", "MENAGE", "MONGOL",
    ],
  },
  {
    id: "ruche-voyages",
    center: "V",
    outer: ["O", "Y", "A", "G", "E", "S"],
    extraWords: [
      "VOYAGES", "VOYAGE", "VOYAGER", "VAGUE", "VAGUES", "VASE", "VASES", "VAYS",
      "VEGA", "VESA", "VESSE", "VOGUE", "VOGUES", "VOIE", "VOIES", "VOIS",
      "VOIX", "VOLE", "VOTE", "VOUS", "VOYA", "VOYAGEE", "VOYEZ", "AVAS",
      "AVEC", "AVES", "AVEU", "AVIS", "AVOE", "EVAS", "GAVE", "GAVER",
      "GAVES", "GRAVE", "LAVE", "LAVER", "LOVE", "NAVE", "NOVE", "OGIVE",
      "OVAE", "PAVE", "RAVE", "REVE", "RIVE", "SAVE", "SAVOY", "SEVE",
      "SOYE", "VAGAL", "VAGIN", "VALSE", "VAPE", "VASEE", "VASTE", "VEGE",
    ],
  },
];

export function buildValidWordsForHive(hive: HivePuzzle): Set<string> {
  const allowed = new Set([hive.center, ...hive.outer]);
  const valid = new Set<string>();

  const checkAndAdd = (raw: string) => {
    const w = raw
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z]/g, "");
    if (w.length < 4) return;
    if (!w.includes(hive.center)) return;
    for (const ch of w) {
      if (!allowed.has(ch)) return;
    }
    valid.add(w);
  };

  for (const w of hive.extraWords) checkAndAdd(w);
  for (const w of CLASSIQUE_VALID_SET) checkAndAdd(w);

  return valid;
}

export function isPangram(word: string, hive: HivePuzzle): boolean {
  const letters = [hive.center, ...hive.outer];
  return letters.every((l) => word.includes(l));
}

export function scoreWord(word: string, hive: HivePuzzle): number {
  const base = word.length === 4 ? 1 : word.length;
  return base + (isPangram(word, hive) ? 7 : 0);
}
