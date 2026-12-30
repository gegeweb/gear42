import type { Translate } from "./identity";
export const groups = (t: Translate) => [
  t("Photos et illustrations", "Photos and illustrations"),
  t("Documents techniques", "Technical documents"),
  t("Plans et fichiers techniques", "Drawings and technical files"),
  t("Audio et vidéo", "Audio and video"),
  t("Logiciels et micrologiciels", "Software and firmware"),
  t("Justificatifs et documents internes", "Evidence and internal documents"),
];
export type Attachment = {
  id: string;
  group: number;
  role: string;
  caption: string;
  main: boolean;
  publish: boolean;
  revision: string;
  proof: boolean;
  evidenceOnly?: boolean;
  crop: boolean;
  source: number;
};
export type RecordEntry = {
  time: number;
  before: Attachment[];
  after: Attachment[];
};
export const mediaStore = new Map<
  string,
  { rows: Attachment[]; history: RecordEntry[] }
>();
export function library(t: Translate) {
  const entry = (
    id: string,
    group: number,
    title: string,
    format: string,
    info: string,
    detail: string,
    lang = "",
    revision = "1",
    status = 0,
  ) => ({ id, group, title, format, info, detail, lang, revision, status });
  return [
    entry(
      "front",
      0,
      t("Vue de face", "Front view"),
      "PNG",
      "1600 × 1200",
      t("Illustration de démonstration · Face", "Demo illustration · Front"),
    ),
    entry(
      "back",
      0,
      t("Connectique", "Connectors"),
      "PNG",
      "1600 × 1200",
      t("Vue arrière · Panneau de connexion", "Rear view · Connector panel"),
    ),
    entry(
      "side",
      0,
      t("Profil", "Side view"),
      "PNG",
      "1600 × 1200",
      t("Vue latérale · Points de fixation", "Side view · Mounting points"),
    ),
    entry(
      "manual",
      1,
      t("Manuel utilisateur", "User manual"),
      "PDF",
      "FR / EN · 48 p.",
      t("Page 7 · Tableau 3 · Poids net", "Page 7 · Table 3 · Net weight"),
      "FR EN",
      "C",
    ),
    entry(
      "spec",
      1,
      t("Fiche fabricant", "Manufacturer sheet"),
      "PDF",
      "FR · 2 p.",
      t(
        "Caractéristiques · Dimensions et poids",
        "Specifications · Dimensions and weight",
      ),
      "FR",
      "2.1",
    ),
    entry(
      "plan",
      2,
      t("Symbole hybride", "Hybrid symbol"),
      "VWX",
      "Vectorworks · 2025",
      t(
        "Insertion 2D testée · Géométrie 3D à vérifier",
        "2D insertion tested · Check 3D geometry",
      ),
      "",
      "2",
      1,
    ),
    entry(
      "movie",
      3,
      t("Démonstration", "Demonstration"),
      "MP4",
      "04:30 · EN",
      t(
        "Sous-titres FR · Séquence de démonstration",
        "French subtitles · Demo sequence",
      ),
      "FR EN",
    ),
    entry(
      "app",
      4,
      t("Éditeur système", "System editor"),
      "DMG",
      "macOS · ARM64",
      t(
        "Lien indisponible · Pilote 2.1 requis",
        "Link unavailable · Driver 2.1 required",
      ),
      "EN",
      "3.2",
      2,
    ),
    entry(
      "test",
      5,
      t("Rapport de pesée", "Weighing report"),
      "PDF",
      t("Restreint · 2 mesures", "Restricted · 2 readings"),
      t(
        "Caisse vide 12 kg · Chargée 35 kg · Contenu 23 kg",
        "Empty case 12 kg · Loaded 35 kg · Contents 23 kg",
      ),
      "FR",
      "2",
      1,
    ),
    entry(
      "guide",
      1,
      t("Guide de montage", "Mounting guide"),
      "PDF",
      "EN · 12 p.",
      t("Page 4 · Fixations", "Page 4 · Mounts"),
      "EN",
      "B",
    ),
    entry(
      "drawing",
      0,
      t("Schéma coté", "Dimension drawing"),
      "SVG",
      "800 × 600",
      t("Vue de face · Illustration", "Front view · Illustration"),
    ),
    entry(
      "cad",
      2,
      t("Plan coté", "Dimensioned plan"),
      "DXF",
      "2D · mm",
      t("Vue de dessus", "Top view"),
    ),
    entry(
      "clip",
      3,
      t("Tutoriel", "Tutorial"),
      "MP4",
      "04:30 · FR",
      t("Installation guidée", "Guided setup"),
      "FR",
    ),
    entry(
      "driver",
      4,
      t("Pilote", "Driver"),
      "PKG",
      "macOS",
      t("Version de démonstration", "Demo release"),
      "",
      "2.1",
    ),
    entry(
      "note",
      5,
      t("Relevé de contrôle", "Inspection record"),
      "PDF",
      t("Interne", "Internal"),
      t("Dimensions à confirmer", "Dimensions to confirm"),
      "FR",
    ),
  ];
}
export type Asset = ReturnType<typeof library>[number];
export function attach(a: Asset): Attachment {
  return {
    id: a.id,
    group: a.group,
    role: "",
    caption: "",
    main: false,
    publish: false,
    revision: a.revision,
    proof: false,
    crop: false,
    source: 0,
  };
}
export function loadMedia(key: string, seed: boolean) {
  return (
    mediaStore.get(key) ?? {
      rows: seed
        ? library((a) => a)
            .slice(0, 9)
            .map((a, i) => ({
              ...attach(a),
              main: i === 0,
              publish: i < 5,
              proof: a.id === "manual",
              source: a.id === "app" ? 3 : 0,
            }))
        : [],
      history: [] as RecordEntry[],
    }
  );
}
export function publicMedia(rows: Attachment[]) {
  return JSON.stringify(rows.filter((a) => a.publish));
}
