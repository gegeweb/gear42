const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const {
  root,
  projectRoot,
  revision,
  session,
} = require("./qualification-session.cjs");

const available = [
  {
    id: "ISOLATION-UI",
    file: "tests/qualification-window.cjs",
    criterion:
      "Bannière active, chemins Electron observés sous la session, manifeste présent et identifiants fournisseur inaccessibles.",
  },
  {
    id: "ARTICLE-UI",
    file: "tests/product-window.cjs",
    criterion:
      "Création, consultation et modification d’une fiche article, avec publication PDF et preuves d’interface.",
  },
  {
    id: "ENRICHISSEMENT-UI",
    file: "tests/enrichment-window.cjs",
    criterion:
      "Parcours d’enrichissement avec fournisseur local simulé et contrôles de révision.",
  },
  {
    id: "PUBLICATION-UI",
    file: "tests/pdf-window.cjs",
    criterion:
      "Production et vérification de documents PDF depuis l’interface.",
  },
  {
    id: "TECHNIQUE-UI",
    file: "tests/technical-window.cjs",
    criterion: "Consultation et édition des caractéristiques techniques.",
  },
];
const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice(7);
const selected = only
  ? only.split(",")
  : available.map((scenario) => scenario.id);
const unknown = selected.filter(
  (id) => !available.some((scenario) => scenario.id === id),
);
if (unknown.length)
  throw Error(`Unknown scenario id(s): ${unknown.join(", ")}`);
const results = [];
const screenshots = path.join(root, "screenshots");
const exportDir = path.join(root, "exports");
for (const scenario of available.filter((entry) =>
  selected.includes(entry.id),
)) {
  const scenarioRoot = path.join(root, "scenarios", scenario.id.toLowerCase());
  fs.mkdirSync(scenarioRoot, { recursive: true, mode: 0o700 });
  const nativeTemp = path.join(scenarioRoot, "native-temp");
  fs.mkdirSync(nativeTemp, { recursive: true, mode: 0o700 });
  const logPath = path.join(root, "logs", `${scenario.id}.log`);
  const env = {
    ...process.env,
    GEAR42_QUALIFICATION_DIR: scenarioRoot,
    GEAR42_GIT_REVISION: revision,
    GEAR42_PREVIEW: screenshots,
    GEAR42_RECIPE_EXPORTS: exportDir,
    TMPDIR: nativeTemp,
    TMP: nativeTemp,
    TEMP: nativeTemp,
  };
  delete env.GEAR42_ENRICHMENT_E2E_ORIGIN;
  const start = Date.now();
  const execution = spawnSync(process.execPath, [scenario.file], {
    cwd: projectRoot,
    env,
    encoding: "utf8",
    timeout: 180_000,
  });
  const output = `${execution.stdout ?? ""}${execution.stderr ?? ""}`;
  fs.writeFileSync(
    logPath,
    output || (execution.error?.message ?? "No process output") + "\n",
    { mode: 0o600 },
  );
  const passed =
    execution.status === 0 && !execution.error && !execution.signal;
  results.push({
    id: scenario.id,
    criterion: scenario.criterion,
    expected: "Le parcours UI se termine sans assertion en échec.",
    observed: passed
      ? "Processus terminé avec code 0."
      : (execution.error?.message ??
        `code=${execution.status}; signal=${execution.signal ?? "none"}`),
    status: passed ? "Réussi" : "Échoué",
    durationMs: Date.now() - start,
    control: "Electron/Playwright; fixture et catalogue isolés",
    proof: [logPath, path.join(scenarioRoot, "isolation.json")],
  });
  console.log(
    `${passed ? "✓" : "✗"} ${scenario.id} (${Date.now() - start} ms)`,
  );
  if (!passed) console.error(output.slice(-4000));
}
for (const scenario of available.filter(
  (entry) => !selected.includes(entry.id),
)) {
  results.push({
    id: scenario.id,
    criterion: scenario.criterion,
    expected: "Scénario exécuté lorsqu’il est sélectionné.",
    observed: "Non lancé dans cette sélection.",
    status: "Non testé",
    durationMs: 0,
    control: "non exécuté",
    proof: [],
  });
}
const screenshotFiles = fs.existsSync(screenshots)
  ? fs.readdirSync(screenshots).filter((file) => file.endsWith(".png"))
  : [];
const exportFiles = fs.existsSync(exportDir) ? fs.readdirSync(exportDir) : [];
const scenarioIsolation = Object.fromEntries(
  available.map((scenario) => {
    const manifestPath = path.join(
      root,
      "scenarios",
      scenario.id.toLowerCase(),
      "isolation.json",
    );
    return [
      scenario.id,
      fs.existsSync(manifestPath)
        ? JSON.parse(fs.readFileSync(manifestPath, "utf8"))
        : {
            status: selected.includes(scenario.id) ? "not observed" : "not run",
          },
    ];
  }),
);
const selectedUserDataPaths = selected
  .map((id) => scenarioIsolation[id]?.observedPaths?.userData)
  .filter(Boolean);
const independentSessions =
  selected.length > 1 &&
  selectedUserDataPaths.length === selected.length &&
  new Set(selectedUserDataPaths).size === selected.length;
const isolation = {
  ...session,
  schemaVersion: 16,
  isolation: results
    .filter((entry) => selected.includes(entry.id))
    .every(
      (entry) =>
        entry.status === "Réussi" &&
        scenarioIsolation[entry.id].isolation === "passed",
    )
    ? independentSessions || selected.length < 2
      ? "passed"
      : "failed or partial"
    : "failed or partial",
  independentSessions:
    selected.length < 2
      ? "not tested across multiple scenarios"
      : independentSessions
        ? "passed; each scenario has a distinct userData path"
        : "failed",
  configuredPathsByScenario: Object.fromEntries(
    Object.entries(scenarioIsolation).map(([id, value]) => [
      id,
      value.configuredPaths ?? null,
    ]),
  ),
  observedPathsByScenario: Object.fromEntries(
    Object.entries(scenarioIsolation).map(([id, value]) => [
      id,
      value.observedPaths ?? null,
    ]),
  ),
  verifiedWritesByScenario: Object.fromEntries(
    Object.entries(scenarioIsolation).map(([id, value]) => [
      id,
      value.verifiedWrites ?? null,
    ]),
  ),
  providerMode: "No external calls; local fixtures only",
  limitations: [
    "macOS system services and operating-system writes outside Gear42-controlled paths are not isolated",
    "the packaged macOS bundle is not qualified by these development recipes",
  ],
};
fs.writeFileSync(
  path.join(root, "isolation.json"),
  JSON.stringify(isolation, null, 2) + "\n",
  { mode: 0o600 },
);
const report = [
  "# Rapport de recette automatisée — Gear42",
  "",
  `Session : ${session.sessionId}`,
  `Application : ${session.projectVersion} · révision ${revision}`,
  `Plateforme : ${process.platform} ${process.arch} · Node ${process.version} · Electron ${session.electronVersion}`,
  "Fournisseurs : désactivés, à l’exception de fixtures locales déterministes explicitement activées par un scénario.",
  "",
  "| Scénario | Critère | Statut | Durée | Contrôle | Preuves |",
  "|---|---|---:|---:|---|---|",
  ...results.map(
    (entry) =>
      `| ${entry.id} | ${entry.criterion} Observé : ${entry.observed} | ${entry.status} | ${(entry.durationMs / 1000).toFixed(1)} s | ${entry.control} | ${entry.proof.map((file) => path.relative(root, file)).join(", ")} |`,
  ),
  "",
  `Captures produites : ${screenshotFiles.length} (${screenshotFiles.map((file) => `screenshots/${file}`).join(", ") || "aucune"}). Leur production ne vaut pas inspection visuelle.`,
  `Exports produits : ${exportFiles.length} (${exportFiles.map((file) => `exports/${file}`).join(", ") || "aucun"}).`,
  "Les journaux et manifestes par scénario se trouvent dans logs/ et scenarios/.",
  "",
].join("\n");
fs.writeFileSync(
  path.join(root, "results.json"),
  JSON.stringify({ session, results }, null, 2) + "\n",
  { mode: 0o600 },
);
fs.writeFileSync(path.join(root, "rapport.md"), report, { mode: 0o600 });
console.log(`Rapport : ${path.join(root, "rapport.md")}`);
process.exitCode = results.some((entry) => entry.status !== "Réussi") ? 1 : 0;
