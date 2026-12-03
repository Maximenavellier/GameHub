/** Noms français pour les principaux pays de world-atlas/countries-110m.json */
export const COUNTRY_NAMES_FR: Record<string, string> = {
  "004": "Afghanistan", "008": "Albanie", "012": "Algérie", "024": "Angola",
  "032": "Argentine", "036": "Australie", "040": "Autriche", "050": "Bangladesh",
  "056": "Belgique", "068": "Bolivie", "076": "Brésil", "100": "Bulgarie",
  "104": "Myanmar", "116": "Cambodge", "120": "Cameroun", "124": "Canada",
  "144": "Sri Lanka", "152": "Chili", "156": "Chine", "170": "Colombie",
  "180": "RD Congo", "188": "Costa Rica", "191": "Croatie", "192": "Cuba",
  "203": "Tchéquie", "208": "Danemark", "218": "Équateur", "231": "Éthiopie",
  "246": "Finlande", "250": "France", "276": "Allemagne", "288": "Ghana",
  "300": "Grèce", "304": "Groenland", "320": "Guatemala", "348": "Hongrie",
  "352": "Islande", "356": "Inde", "360": "Indonésie", "364": "Iran",
  "368": "Irak", "372": "Irlande", "376": "Israël", "380": "Italie",
  "384": "Côte d'Ivoire", "388": "Jamaïque", "392": "Japon", "398": "Kazakhstan",
  "400": "Jordanie", "404": "Kenya", "408": "Corée du Nord", "410": "Corée du Sud",
  "414": "Koweït", "434": "Libye", "450": "Madagascar", "458": "Malaisie",
  "466": "Mali", "484": "Mexique", "496": "Mongolie", "504": "Maroc",
  "508": "Mozambique", "516": "Namibie", "524": "Népal", "528": "Pays-Bas",
  "554": "Nouvelle-Zélande", "566": "Nigeria", "578": "Norvège", "586": "Pakistan",
  "591": "Panama", "600": "Paraguay", "604": "Pérou", "608": "Philippines",
  "616": "Pologne", "620": "Portugal", "634": "Qatar", "642": "Roumanie",
  "643": "Russie", "682": "Arabie saoudite", "686": "Sénégal", "688": "Serbie",
  "704": "Vietnam", "710": "Afrique du Sud", "724": "Espagne", "729": "Soudan",
  "752": "Suède", "756": "Suisse", "760": "Syrie", "764": "Thaïlande",
  "784": "Émirats arabes unis", "788": "Tunisie", "792": "Turquie", "800": "Ouganda",
  "804": "Ukraine", "818": "Égypte", "826": "Royaume-Uni", "834": "Tanzanie",
  "840": "États-Unis", "858": "Uruguay", "860": "Ouzbékistan", "862": "Venezuela",
  "887": "Yémen", "894": "Zambie", "716": "Zimbabwe",
};

export function getCountryNameFr(isoNumeric: string, fallback?: string): string {
  const padded = isoNumeric.padStart(3, "0");
  return COUNTRY_NAMES_FR[padded] ?? fallback ?? `Pays #${padded}`;
}
