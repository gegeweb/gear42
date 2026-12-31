import React from "react";
import {
  countries,
  decimal,
  distributed,
  kinds,
  shipment,
  volume,
  type Freight,
} from "./freight";
import type { Identity, Translate } from "./identity";
import {
  calculateLoad,
  type LoadConfiguration,
  type LoadLine,
} from "../desktop/logistics";
import type {
  FreightComparison,
  FreightConfiguration,
  FreightDemand,
} from "../desktop/freight-calculator";
import {
  expandComposition,
  withProvidedAccessories,
  type PlannerProfile,
} from "../desktop/planner";
import "./logistics.css";

export function Logistics({
  packing: packages,
  articleId,
  d,
  update,
  editing,
  t,
  weightLabel,
  weight,
  weigh,
  speaker,
  identify,
  sim,
  setSim,
  articles,
  relationships,
}: {
  articleId: string;
  packing: {
    index: number;
    relation: string;
    preferred: boolean;
    capacity: number;
    label: string;
    tare: number | null;
    litres: number | null;
  }[];
  d: Identity;
  update: (d: Identity) => void;
  editing: boolean;
  t: Translate;
  weightLabel: string;
  weight: string;
  weigh: (s: string) => void;
  speaker: boolean;
  identify: () => void;
  sim: { qty: string; choice: number; advanced: boolean };
  setSim: (s: typeof sim) => void;
  articles: {
    id: string;
    name: string;
    netKg: number | null;
    volumeM3: number | null;
    configurations: LoadConfiguration[];
    plannerProfile?: PlannerProfile;
  }[];
  relationships: {
    from: string;
    to: string;
    type: number;
    qty: number;
    removed: string;
  }[];
}) {
  const f = d.freight,
    digital = f.kind === 4,
    accessory = f.kind === 1,
    box = f.kind === 2,
    split = distributed(f),
    locale = t("fr", "en");
  const patch = (part: Partial<Freight>) =>
    update({ ...d, freight: { ...f, ...part } });
  const num = (n: number | null, u: string) =>
    n === null || !Number.isFinite(n)
      ? "—"
      : n.toLocaleString(locale, { maximumSignificantDigits: 9 }) + " " + u;
  const kg = decimal(weight),
    money = decimal(f.amount);
  const price = (q: number) =>
    money === null ||
    !Number.isFinite(money) ||
    !Number.isSafeInteger(Math.round(money * 100) * q)
      ? "—"
      : ((Math.round(money * 100) * q) / 100).toLocaleString(locale, {
          style: "currency",
          currency: f.currency,
        });
  const qty = Number(sim.qty),
    valid = Number.isInteger(qty) && qty > 0 && qty <= 9999;
  const preferredRelation =
    packages.find((p) => p.preferred)?.relation ?? f.principal;
  const choice = Math.max(
    0,
    packages.findIndex((p, index) =>
      sim.choice < 0 ? p.relation === preferredRelation : index === sim.choice,
    ),
  );
  const loads = packages.map((p) => shipment(p, qty, kg)),
    result = loads[choice];
  const country = countries.find((c) => c[0] === f.origin);
  const caption = (c: string[]) =>
    t(c[2], c[3]) +
    " · " +
    c[0] +
    " / " +
    c[1] +
    " · " +
    (c[4] === "Other"
      ? t("Hors UE", "Non-EU")
      : c[4] === "UE"
        ? t("UE", "EU")
        : "FR");
  const dims = (
    id: "transport" | "inside" | "usable" | "use",
    title: string,
  ) => {
    const v = f[id],
      names = [
        t("Largeur", "Width"),
        t("Hauteur", "Height"),
        t("Profondeur", "Depth"),
      ];
    if (!editing && !v.some(Boolean)) return null;
    return (
      <div className="dimensions">
        <div className="freight-line">
          <b>{title}</b>
          <span>{num(volume(v), "m³")}</span>
        </div>
        {editing ? (
          <div className="freight-grid">
            {names.map((n, i) => (
              <label key={n}>
                {n} · mm
                <input
                  inputMode="decimal"
                  aria-label={title + " · " + n}
                  value={v[i]}
                  placeholder="—"
                  onChange={(ev) =>
                    patch({
                      [id]: v.map((x, j) => (j === i ? ev.target.value : x)),
                    })
                  }
                />
              </label>
            ))}
          </div>
        ) : (
          <span>
            {v
              .map((x) =>
                x ? num(Number(decimal(x)) / (box ? 10 : 1), "").trim() : "—",
              )
              .join(" × ")}{" "}
            {box ? "cm" : "mm"}
          </span>
        )}
      </div>
    );
  };
  const card = (label: string, value: string) => (
    <div>
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
  const quantity = (
    <label>
      {t("Quantité", "Quantity")}
      <input
        type="number"
        min={1}
        max={9999}
        value={sim.qty}
        onChange={(ev) => setSim({ ...sim, qty: ev.target.value })}
      />
    </label>
  );
  const gross = t("Poids brut", "Gross weight"),
    net = weightLabel,
    val = t("Valeur unitaire", "Unit value");
  const [plan, showPlan] = React.useState(false);
  const [configId, setConfigId] = React.useState("");
  const [lineArticle, setLineArticle] = React.useState("");
  const [lineQty, setLineQty] = React.useState("1");
  const [lineRole, setLineRole] = React.useState<LoadLine["role"]>("content");
  const [lineBasis, setLineBasis] = React.useState("");
  const [lineCompartment, setLineCompartment] = React.useState("");
  const [weighValue, setWeighValue] = React.useState("");
  const [weighSource, setWeighSource] = React.useState("");
  const [extraArticle, setExtraArticle] = React.useState("");
  const [extraQuantity, setExtraQuantity] = React.useState("1");
  const [extraDemand, setExtraDemand] = React.useState<
    { article: string; quantity: number }[]
  >([]);
  const [comparison, setComparison] = React.useState<FreightComparison | null>(
    null,
  );
  const [comparisonError, setComparisonError] = React.useState("");
  const [comparisonBusy, setComparisonBusy] = React.useState(false);
  const configs = f.configurations ?? [];
  const selectedConfig =
    configs.find((config) => config.id === configId) ?? configs[0];
  const updateConfig = (
    id: string,
    change: Partial<LoadConfiguration>,
    revision = true,
  ) =>
    patch({
      configurations: configs.map((config) =>
        config.id === id
          ? {
              ...config,
              ...change,
              revision: config.revision + (revision ? 1 : 0),
            }
          : config,
      ),
    });
  const addConfiguration = () => {
    const config: LoadConfiguration = {
      id: crypto.randomUUID(),
      revision: 1,
      name: t("Nouvelle configuration", "New configuration"),
      contents: [],
      tareKg: kg,
      payloadLimitKg: null,
      grossLimitKg: null,
      partialAllowed: false,
      status: "draft",
      weighings: [],
      publish: false,
    };
    patch({ configurations: [...configs, config] });
    setConfigId(config.id);
  };
  const addLoadLine = () => {
    if (
      !selectedConfig ||
      !lineArticle ||
      !Number.isSafeInteger(Number(lineQty)) ||
      Number(lineQty) < 1
    )
      return;
    updateConfig(selectedConfig.id, {
      contents: [
        ...selectedConfig.contents,
        {
          article: lineArticle,
          quantity: Number(lineQty),
          role: lineRole,
          compartment: lineCompartment.trim(),
          ...(lineRole === "per-unit" && lineBasis
            ? { basisArticle: lineBasis }
            : {}),
        },
      ],
    });
  };
  const addWeighing = () => {
    const measured = decimal(weighValue);
    if (
      !selectedConfig ||
      measured === null ||
      !Number.isFinite(measured) ||
      !weighSource.trim()
    )
      return;
    updateConfig(
      selectedConfig.id,
      {
        weighings: [
          ...selectedConfig.weighings,
          {
            id: crypto.randomUUID(),
            configRevision: selectedConfig.revision,
            grossKg: measured,
            date: new Date().toISOString(),
            source: weighSource.trim(),
            proof: weighSource.trim(),
          },
        ],
      },
      false,
    );
    setWeighValue("");
  };
  const calculationInput = React.useMemo(() => {
    try {
      const requested = new Map<string, number>([[articleId, qty]]);
      for (const row of extraDemand)
        requested.set(
          row.article,
          (requested.get(row.article) ?? 0) + row.quantity,
        );
      const graph = new Map(
        articles.map((item) => [
          item.id,
          item.plannerProfile?.composition ?? [],
        ]),
      );
      const expanded: Record<string, number> = {};
      const owners: { article: string; quantity: number }[] = [];
      for (const [id, quantity] of requested) {
        owners.push({ article: id, quantity });
        const result = expandComposition(id, quantity, graph);
        if (result.cycles.length) throw Error("Composition cycle");
        for (const [part, count] of Object.entries(result.demand))
          expanded[part] = (expanded[part] ?? 0) + count;
      }
      const available = withProvidedAccessories(
        expanded,
        [
          ...owners,
          ...Object.entries(expanded).map(([article, quantity]) => ({
            article,
            quantity,
          })),
        ],
        relationships,
      );
      const demand: FreightDemand[] = Object.entries(available).map(
        ([id, quantity]) => ({
          article: id,
          quantity,
          netKg: articles.find((item) => item.id === id)?.netKg ?? null,
        }),
      );
      const configurations: FreightConfiguration[] = articles.flatMap((owner) =>
        owner.configurations.flatMap((config) => {
          if (config.status !== "confirmed") return [];
          const contentLines = config.contents.filter(
            (line) => line.role === "content",
          );
          if (!contentLines.length) return [];
          const variants: number[][] = [];
          const chosen: number[] = [];
          const enumerate = (index: number) => {
            if (index === contentLines.length) {
              variants.push([...chosen]);
              return;
            }
            const line = contentLines[index];
            const minimum = config.partialAllowed ? 1 : line.quantity;
            for (let count = minimum; count <= line.quantity; count++) {
              chosen.push(count);
              enumerate(index + 1);
              chosen.pop();
              if (variants.length > 200)
                throw Error("Too many partial load variants");
            }
          };
          enumerate(0);
          return variants.flatMap((quantities, variantIndex) => {
            const contents: Record<string, number> = {};
            let contentIndex = 0;
            const lines = config.contents.map((line) => {
              if (line.role !== "content") return line;
              const quantity = quantities[contentIndex++];
              contents[line.article] = (contents[line.article] ?? 0) + quantity;
              return { ...line, quantity };
            });
            const load = calculateLoad(
              { ...config, contents: lines },
              new Map(articles.map((item) => [item.id, { netKg: item.netKg }])),
            );
            if (load.contradictory || load.limitExceeded) return [];
            const fullVariant = quantities.every(
              (quantity, index) => quantity === contentLines[index].quantity,
            );
            return [
              {
                id:
                  owner.id +
                  "/" +
                  config.id +
                  (fullVariant ? "" : "/partial-" + variantIndex),
                name:
                  owner.name +
                  " · " +
                  config.name +
                  (fullVariant ? "" : " · " + t("partiel", "partial")),
                contents,
                tareKg: config.tareKg,
                accessoriesKg:
                  load.missing.length === 0 ? load.accessoriesKg : null,
                measuredGrossKg: fullVariant ? load.measuredGrossKg : null,
                volumeM3: owner.volumeM3,
                payloadLimitKg: config.payloadLimitKg,
                grossLimitKg: config.grossLimitKg,
              },
            ];
          });
        }),
      );
      return { demand, configurations, error: "" };
    } catch (error) {
      return {
        demand: [] as FreightDemand[],
        configurations: [] as FreightConfiguration[],
        error: error instanceof Error ? error.message : "Invalid load",
      };
    }
  }, [articleId, articles, extraDemand, qty, relationships]);
  const calculationKey = JSON.stringify(calculationInput);
  React.useEffect(() => {
    if (!sim.advanced) {
      setComparison(null);
      setComparisonBusy(false);
      setComparisonError("");
      return;
    }
    if (calculationInput.error) {
      setComparisonError(calculationInput.error);
      setComparisonBusy(false);
      return;
    }
    if (!calculationInput.configurations.length) {
      setComparison(null);
      setComparisonError(
        t(
          "Aucune configuration de chargement enregistrée",
          "No saved load configuration",
        ),
      );
      setComparisonBusy(false);
      return;
    }
    // Vite rewrites this worker URL at build time; TypeScript's CommonJS config
    // does not model the browser-side import.meta used by Vite.
    // @ts-expect-error Vite worker URL transform
    const worker = new Worker(new URL("./freight-worker.ts", import.meta.url), {
      type: "module",
    });
    setComparison(null);
    setComparisonError("");
    setComparisonBusy(true);
    worker.onmessage = (
      event: MessageEvent<{
        ok: boolean;
        result?: FreightComparison;
        error?: string;
      }>,
    ) => {
      setComparisonBusy(false);
      if (event.data.ok && event.data.result) setComparison(event.data.result);
      else setComparisonError(event.data.error ?? "Invalid load");
    };
    worker.postMessage({
      demand: calculationInput.demand,
      configurations: calculationInput.configurations,
    });
    return () => worker.terminate();
  }, [sim.advanced, calculationKey]);
  const [demandArticle, setDemandArticle] = React.useState("");
  const [demandQuantity, setDemandQuantity] = React.useState("1");
  const addDemand = () => {
    const count = Number(demandQuantity);
    if (
      !demandArticle ||
      !Number.isSafeInteger(count) ||
      count < 1 ||
      count > 9999
    )
      return;
    setExtraDemand((rows) => [
      ...rows,
      { article: demandArticle, quantity: count },
    ]);
    setDemandArticle("");
  };
  const calc = packages.length > 0 && !accessory && !box && !digital && !split;
  return (
    <div className="freight">
      <div className="freight-line">
        <div>
          <b>
            {d.code} · {t(kinds[f.kind][0], kinds[f.kind][1])}
          </b>
          <small>
            {[
              d.brand,
              d.model,
              d.sku
                ? "SKU " + d.sku
                : d.skuReason
                  ? t("SKU sans objet", "SKU not applicable")
                  : t("SKU non renseigné", "SKU not supplied"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </div>
        <button onClick={identify}>Identification ↗</button>
      </div>
      {!digital && (
        <div className="freight-grid cards">
          {card(net, num(kg, "kg"))}
          {card(
            t("Volume de transport", "Transport volume"),
            split ? t("Réparti", "Split") : num(volume(f.transport), "m³"),
          )}
          {card(val, price(1))}
        </div>
      )}
      {digital ? (
        <div className="freight-info">
          {t(
            "Immatériel · aucune dimension, masse ou affectation à un colis. Les données physiques antérieures restent en réserve.",
            "Intangible · no dimensions, weight or packing. Previous physical data is retained.",
          )}
        </div>
      ) : (
        <>
          <details open>
            <summary>
              {t("Caractéristiques physiques", "Physical specifications")}
            </summary>
            {editing && f.kind === 3 && (
              <label>
                <input
                  type="checkbox"
                  checked={f.distributed}
                  onChange={(ev) => patch({ distributed: ev.target.checked })}
                />
                {t("Réparti entre plusieurs colis", "Split across packages")}
              </label>
            )}
            {split &&
              (editing ? (
                <label>
                  {t(
                    "Justification de la répartition",
                    "Reason for distribution",
                  )}
                  <input
                    value={f.distributedReason}
                    onChange={(e) =>
                      patch({ distributedReason: e.target.value })
                    }
                  />
                </label>
              ) : (
                <p>{f.distributedReason}</p>
              ))}
            {!split &&
              dims(
                "transport",
                box
                  ? t("Extérieur fermé", "Closed exterior")
                  : t("Transport", "Transport"),
              )}
            {editing && (
              <div className="freight-line">
                <label>
                  {net} · kg
                  <input
                    id="net-weight"
                    aria-label={net + " (kg)"}
                    inputMode="decimal"
                    value={weight}
                    onChange={(ev) => weigh(ev.target.value)}
                  />
                </label>
                {!split && (
                  <label>
                    <input
                      type="checkbox"
                      checked={f.same}
                      onChange={(ev) => patch({ same: ev.target.checked })}
                    />
                    {t("Identique en utilisation", "Same dimensions in use")}
                  </label>
                )}
              </div>
            )}
            {!split && !f.same && dims("use", t("Utilisation", "In use"))}
            {!split && (volume(f.transport) === null || kg === null) && (
              <small>
                {t(
                  "À compléter pour validation · dimensions et poids",
                  "Required for validation · dimensions and weight",
                )}
              </small>
            )}
          </details>
          {box && (
            <details>
              <summary>
                {t("Intérieur et compartiments", "Interior and compartments")}
              </summary>
              {dims("inside", t("Intérieur brut", "Internal"))}
              {dims("usable", t("Espace utile", "Usable space"))}
              {f.compartments.map((x, i) => (
                <div className="freight-line" key={i}>
                  {editing ? (
                    <>
                      <input
                        aria-label={
                          t("Compartiment", "Compartment") + " " + (i + 1)
                        }
                        value={x}
                        onChange={(ev) =>
                          patch({
                            compartments: f.compartments.map((c, j) =>
                              i === j ? ev.target.value : c,
                            ),
                          })
                        }
                      />
                      <button
                        onClick={() =>
                          patch({
                            compartments: f.compartments.filter(
                              (_, j) => i !== j,
                            ),
                          })
                        }
                      >
                        ×
                      </button>
                    </>
                  ) : (
                    x
                  )}
                </div>
              ))}
              {editing && (
                <button
                  onClick={() =>
                    patch({ compartments: [...f.compartments, ""] })
                  }
                >
                  + {t("Compartiment", "Compartment")}
                </button>
              )}
            </details>
          )}
          {box && (
            <details open>
              <summary>
                {t("Configurations et pesées", "Configurations and weighings")}
              </summary>
              {configs.map((config) => (
                <button
                  key={config.id}
                  type="button"
                  aria-pressed={selectedConfig?.id === config.id}
                  onClick={() => setConfigId(config.id)}
                >
                  {config.name} · v{config.revision} ·{" "}
                  {config.status === "confirmed"
                    ? t("confirmée", "confirmed")
                    : t("préparation", "draft")}
                </button>
              ))}
              {editing && (
                <button type="button" onClick={addConfiguration}>
                  {t("Ajouter une configuration", "Add configuration")}
                </button>
              )}
              {selectedConfig && (
                <div className="freight-configuration">
                  {editing ? (
                    <label>
                      {t("Nom", "Name")}
                      <input
                        value={selectedConfig.name}
                        onChange={(event) =>
                          updateConfig(selectedConfig.id, {
                            name: event.target.value,
                          })
                        }
                      />
                    </label>
                  ) : (
                    <b>{selectedConfig.name}</b>
                  )}
                  <p>
                    {t("Tare", "Tare")}: {num(selectedConfig.tareKg, "kg")} ·{" "}
                    {t("Charge utile max.", "Payload limit")}:{" "}
                    {num(selectedConfig.payloadLimitKg, "kg")} ·{" "}
                    {t("Brut max.", "Gross limit")}:{" "}
                    {num(selectedConfig.grossLimitKg, "kg")}
                  </p>
                  {(() => {
                    const load = calculateLoad(
                      selectedConfig,
                      new Map(
                        articles.map((item) => [
                          item.id,
                          { netKg: item.netKg },
                        ]),
                      ),
                    );
                    return (
                      <p>
                        {t("Brut calculé", "Calculated gross")}:{" "}
                        {num(load.calculatedGrossKg, "kg")} ·{" "}
                        {t("Brut mesuré", "Measured gross")}:{" "}
                        {num(load.measuredGrossKg, "kg")} ·{" "}
                        {t("Brut retenu", "Retained gross")}:{" "}
                        {num(load.retainedGrossKg, "kg")}
                        {load.contradictory && (
                          <small role="alert">
                            {" "}
                            ·{" "}
                            {t(
                              "Pesée contradictoire suspendue",
                              "Contradictory weighing suspended",
                            )}
                          </small>
                        )}
                        {load.limitExceeded && (
                          <small role="alert">
                            {" "}
                            · {t("Limite dépassée", "Limit exceeded")}
                          </small>
                        )}
                        {!load.complete && (
                          <small>
                            {" "}
                            · {t("Masse incomplète", "Incomplete mass")} (
                            {load.missing.length})
                          </small>
                        )}
                      </p>
                    );
                  })()}
                  {editing && (
                    <>
                      <label>
                        {t("Tare kg", "Tare kg")}
                        <input
                          inputMode="decimal"
                          value={selectedConfig.tareKg ?? ""}
                          onChange={(event) =>
                            updateConfig(selectedConfig.id, {
                              tareKg: decimal(event.target.value),
                            })
                          }
                        />
                      </label>
                      <label>
                        {t("Charge utile max. kg", "Payload limit kg")}
                        <input
                          inputMode="decimal"
                          value={selectedConfig.payloadLimitKg ?? ""}
                          onChange={(event) =>
                            updateConfig(selectedConfig.id, {
                              payloadLimitKg: decimal(event.target.value),
                            })
                          }
                        />
                      </label>
                      <label>
                        {t("Poids brut max. kg", "Gross limit kg")}
                        <input
                          inputMode="decimal"
                          value={selectedConfig.grossLimitKg ?? ""}
                          onChange={(event) =>
                            updateConfig(selectedConfig.id, {
                              grossLimitKg: decimal(event.target.value),
                            })
                          }
                        />
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={selectedConfig.partialAllowed}
                          onChange={(event) =>
                            updateConfig(selectedConfig.id, {
                              partialAllowed: event.target.checked,
                            })
                          }
                        />
                        {t(
                          "Autoriser le chargement partiel",
                          "Allow partial load",
                        )}
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={selectedConfig.status === "confirmed"}
                          onChange={(event) =>
                            updateConfig(selectedConfig.id, {
                              status: event.target.checked
                                ? "confirmed"
                                : "draft",
                            })
                          }
                        />
                        {t(
                          "Configuration confirmée",
                          "Configuration confirmed",
                        )}
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={selectedConfig.publish}
                          onChange={(event) =>
                            updateConfig(selectedConfig.id, {
                              publish: event.target.checked,
                            })
                          }
                        />
                        {t(
                          "Publier la configuration sur la fiche",
                          "Publish configuration on product sheet",
                        )}
                      </label>
                      <div className="freight-line">
                        <select
                          aria-label={t("Article du chargement", "Load item")}
                          value={lineArticle}
                          onChange={(event) =>
                            setLineArticle(event.target.value)
                          }
                        >
                          <option value="">—</option>
                          {articles.map((article) => (
                            <option key={article.id} value={article.id}>
                              {article.name}
                            </option>
                          ))}
                        </select>
                        <input
                          aria-label={t("Quantité chargée", "Load quantity")}
                          type="number"
                          min="1"
                          max="9999"
                          value={lineQty}
                          onChange={(event) => setLineQty(event.target.value)}
                        />
                        <input
                          aria-label={t(
                            "Compartiment de la ligne",
                            "Line compartment",
                          )}
                          value={lineCompartment}
                          onChange={(event) =>
                            setLineCompartment(event.target.value)
                          }
                        />
                        <select
                          aria-label={t("Rôle du chargement", "Load role")}
                          value={lineRole}
                          onChange={(event) =>
                            setLineRole(event.target.value as LoadLine["role"])
                          }
                        >
                          <option value="content">
                            {t("Contenu", "Contents")}
                          </option>
                          <option value="per-unit">
                            {t("Par unité", "Per unit")}
                          </option>
                          <option value="fixed">
                            {t("Fixe par colis", "Fixed per package")}
                          </option>
                        </select>
                        {lineRole === "per-unit" && (
                          <select
                            aria-label={t("Unité de référence", "Basis item")}
                            value={lineBasis}
                            onChange={(event) =>
                              setLineBasis(event.target.value)
                            }
                          >
                            <option value="">—</option>
                            {articles.map((article) => (
                              <option key={article.id} value={article.id}>
                                {article.name}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          disabled={!lineArticle}
                          onClick={addLoadLine}
                        >
                          {t("Ajouter ligne", "Add line")}
                        </button>
                      </div>
                    </>
                  )}
                  <ul>
                    {selectedConfig.contents.map((line, index) => (
                      <li key={index}>
                        {articles.find((article) => article.id === line.article)
                          ?.name ?? line.article}{" "}
                        · {line.quantity} ·{" "}
                        {t(
                          line.role === "fixed"
                            ? "fixe par colis"
                            : line.role === "per-unit"
                              ? "par unité"
                              : "contenu",
                          line.role === "fixed"
                            ? "fixed per package"
                            : line.role === "per-unit"
                              ? "per unit"
                              : "contents",
                        )}
                        {line.basisArticle
                          ? ` · ${t("pour", "for")} ${articles.find((article) => article.id === line.basisArticle)?.name ?? line.basisArticle}`
                          : ""}
                        {line.compartment
                          ? ` · ${t("compartiment", "compartment")} ${line.compartment}`
                          : ""}
                        {editing && (
                          <label>
                            {t("Compartiment", "Compartment")}
                            <input
                              aria-label={t(
                                "Modifier le compartiment",
                                "Edit compartment",
                              )}
                              value={line.compartment}
                              onChange={(event) =>
                                updateConfig(selectedConfig.id, {
                                  contents: selectedConfig.contents.map(
                                    (row, i) =>
                                      i === index
                                        ? {
                                            ...row,
                                            compartment: event.target.value,
                                          }
                                        : row,
                                  ),
                                })
                              }
                            />
                          </label>
                        )}
                        {editing && (
                          <button
                            type="button"
                            onClick={() =>
                              updateConfig(selectedConfig.id, {
                                contents: selectedConfig.contents.filter(
                                  (_, i) => i !== index,
                                ),
                              })
                            }
                          >
                            {t("Retirer", "Remove")}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                  <p>
                    {t("Pesées applicables", "Applicable weighings")}:{" "}
                    {selectedConfig.weighings
                      .filter(
                        (weighing) =>
                          weighing.configRevision === selectedConfig.revision,
                      )
                      .map(
                        (weighing) =>
                          `${num(weighing.grossKg, "kg")} · ${weighing.date}`,
                      )
                      .join("; ") || "—"}
                  </p>
                  {editing && (
                    <div className="freight-line">
                      <label>
                        {t("Brut mesuré kg", "Measured gross kg")}
                        <input
                          inputMode="decimal"
                          value={weighValue}
                          onChange={(event) =>
                            setWeighValue(event.target.value)
                          }
                        />
                      </label>
                      <label>
                        {t("Source et justificatif", "Source and evidence")}
                        <input
                          value={weighSource}
                          onChange={(event) =>
                            setWeighSource(event.target.value)
                          }
                        />
                      </label>
                      <button
                        type="button"
                        disabled={!weighValue || !weighSource.trim()}
                        onClick={addWeighing}
                      >
                        {t("Ajouter la pesée", "Add weighing")}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </details>
          )}
          {calc && (
            <>
              <details>
                <summary>
                  {t("Conditionnements et chargements", "Packaging and loads")}{" "}
                  · {packages.length}
                </summary>
                {packages.map((p, i) => (
                  <div className="freight-line option" key={i}>
                    <button
                      disabled={!editing}
                      aria-label={t("Principal", "Default") + " · " + p.label}
                      aria-pressed={p.preferred}
                      onClick={() => {
                        patch({ principal: p.relation });
                        setSim({ ...sim, choice: -1 });
                      }}
                    >
                      {p.preferred ? "★" : "☆"}
                    </button>
                    <div>
                      <b>{p.label}</b>
                      <small>
                        {t("Capacité", "Capacity")} {p.capacity} ·{" "}
                        {num(p.litres === null ? null : p.litres / 1000, "m³")}
                      </small>
                    </div>
                    <span>
                      {p.tare === null
                        ? t("Tare inconnue", "Tare unknown")
                        : t("Tare", "Tare") + " " + num(p.tare, "kg")}
                    </span>
                  </div>
                ))}
              </details>
              <details open>
                <summary>
                  {t("Calculateur logistique", "Shipping calculator")}
                </summary>
                <div className="freight-line controls">
                  {quantity}
                  <label>
                    {t("Conditionnement", "Packaging")}
                    <select
                      value={choice}
                      onChange={(ev) =>
                        setSim({
                          ...sim,
                          choice: packages[+ev.target.value].index,
                        })
                      }
                    >
                      {packages.map((p, i) => (
                        <option key={i} value={i}>
                          {p.preferred ? "★ " : ""}
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    aria-label={t("Comparer", "Compare")}
                    aria-expanded={sim.advanced}
                    onClick={() => setSim({ ...sim, advanced: !sim.advanced })}
                  >
                    {t("Comparer", "Compare")} {sim.advanced ? "−" : "+"}
                  </button>
                </div>
                {valid ? (
                  <>
                    <div className="freight-grid cards">
                      {card(
                        t("Colis", "Packages"),
                        String(result.count) +
                          (result.partial
                            ? t(" · 1 partiel", " · 1 partial")
                            : ""),
                      )}
                      {card(gross, num(result.gross, "kg"))}
                      {card("Volume", num(result.cube, "m³"))}
                    </div>
                    <small>
                      {t("Net demandé", "Requested net")} ·{" "}
                      {num(result.net, "kg")}　{" "}
                      {t("Valeur totale", "Total value")} · {price(qty)}
                    </small>
                    {result.gross === null && (
                      <small>
                        {t(
                          "Brut inconnu · pesée non applicable ou données manquantes.",
                          "Gross unknown · weight not applicable or inputs missing.",
                        )}
                      </small>
                    )}
                    <button
                      aria-expanded={plan}
                      onClick={() => showPlan(!plan)}
                    >
                      {t(
                        "Calculateur avancé · aperçu",
                        "Advanced calculator · preview",
                      )}{" "}
                      {plan ? "−" : "+"}
                    </button>
                    {plan && (
                      <div className="freight-info">
                        <b>
                          {t(
                            "Plan de chargement provisoire",
                            "Draft packing plan",
                          )}{" "}
                          · {packages[choice].label}
                        </b>
                        <p>
                          {Math.floor(qty / packages[choice].capacity)} ×{" "}
                          {t("colis plein", "full package")} ·{" "}
                          {packages[choice].capacity} × {d.code}
                        </p>
                        {result.partial > 0 && (
                          <p>
                            1 × {t("colis partiel", "partial package")} ·{" "}
                            {result.partial} × {d.code}
                          </p>
                        )}
                        <p>
                          {t("Affecté", "Assigned")} · {qty}/{qty} —{" "}
                          {t("Tare totale", "Total tare")} ·{" "}
                          {num(
                            packages[choice].tare === null
                              ? null
                              : packages[choice].tare! * result.count,
                            "kg",
                          )}
                        </p>
                        <small>
                          {t(
                            "Simulation temporaire fondée sur le lien et les mesures enregistrées. Un colis partiel exige une configuration confirmée pour son brut.",
                            "Temporary simulation uses the saved link and measurements. A partial package needs a confirmed configuration to determine gross weight.",
                          )}
                        </small>
                      </div>
                    )}
                    {sim.advanced && (
                      <div className="compare">
                        <fieldset>
                          <legend>
                            {t(
                              "Demande multiréférence temporaire",
                              "Temporary multi-item demand",
                            )}
                          </legend>
                          <p>
                            {t("Demande actuelle", "Current demand")}: {qty} ×{" "}
                            {d.code}
                          </p>
                          {extraDemand.map((row, index) => (
                            <p key={index}>
                              {row.quantity} ×{" "}
                              {articles.find((item) => item.id === row.article)
                                ?.name ?? row.article}{" "}
                              <button
                                type="button"
                                onClick={() =>
                                  setExtraDemand((rows) =>
                                    rows.filter((_, i) => i !== index),
                                  )
                                }
                              >
                                {t("Retirer", "Remove")}
                              </button>
                            </p>
                          ))}
                          <div className="freight-line">
                            <select
                              aria-label={t("Référence à ajouter", "Add item")}
                              value={demandArticle}
                              onChange={(event) =>
                                setDemandArticle(event.target.value)
                              }
                            >
                              <option value="">—</option>
                              {articles.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name}
                                </option>
                              ))}
                            </select>
                            <input
                              aria-label={t(
                                "Quantité demandée",
                                "Demand quantity",
                              )}
                              type="number"
                              min="1"
                              max="9999"
                              value={demandQuantity}
                              onChange={(event) =>
                                setDemandQuantity(event.target.value)
                              }
                            />
                            <button
                              type="button"
                              disabled={!demandArticle}
                              onClick={addDemand}
                            >
                              {t("Ajouter à la demande", "Add to demand")}
                            </button>
                          </div>
                          <small>
                            {t(
                              "La recherche s’exécute dans un worker séparé. Fermer cette comparaison annule le calcul en cours.",
                              "The search runs in a separate worker. Closing this comparison cancels the current calculation.",
                            )}
                          </small>
                        </fieldset>
                        {comparisonBusy && (
                          <p role="status">
                            {t(
                              "Recherche des chargements…",
                              "Searching load configurations…",
                            )}
                          </p>
                        )}
                        {comparisonError && (
                          <p role="alert">{comparisonError}</p>
                        )}
                        {comparison && (
                          <>
                            <p role="status">
                              {comparison.status === "complete"
                                ? t("Recherche complète", "Complete search")
                                : t(
                                    "Recherche bornée · résultats incomplets",
                                    "Bounded search · results incomplete",
                                  )}{" "}
                              · {comparison.nodes}{" "}
                              {t("états explorés", "states explored")}
                            </p>
                            {comparison.scenarios.length ? (
                              <>
                                <p>
                                  {t("Minimum colis", "Minimum packages")}:{" "}
                                  {comparison.minima.packages
                                    .map(
                                      (index) =>
                                        comparison.scenarios[index].packages,
                                    )
                                    .join(", ") || "—"}{" "}
                                  · {t("Minimum brut", "Minimum gross")}:{" "}
                                  {comparison.minima.grossKg
                                    .map((index) =>
                                      comparison.scenarios[
                                        index
                                      ].knownGrossKg.toLocaleString(locale),
                                    )
                                    .join(", ") || "—"}{" "}
                                  kg · {t("Minimum volume", "Minimum volume")}:{" "}
                                  {comparison.minima.volumeM3
                                    .map(
                                      (index) =>
                                        comparison.scenarios[
                                          index
                                        ].volumeM3?.toLocaleString(locale) ??
                                        "—",
                                    )
                                    .join(", ") || "—"}{" "}
                                  m³
                                </p>
                                <table>
                                  <thead>
                                    <tr>
                                      <th>
                                        {t(
                                          "Solution non dominée",
                                          "Non-dominated solution",
                                        )}
                                      </th>
                                      <th>{t("Colis", "Packages")}</th>
                                      <th>{t("Brut connu", "Known gross")}</th>
                                      <th>{t("Volume", "Volume")}</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {comparison.pareto.map((index) => {
                                      const scenario =
                                        comparison.scenarios[index];
                                      return (
                                        <tr key={index}>
                                          <td>
                                            {Object.entries(scenario.counts)
                                              .map(
                                                ([id, count]) =>
                                                  `${count} × ${calculationInput.configurations.find((item) => item.id === id)?.name ?? id}`,
                                              )
                                              .join(" · ")}
                                          </td>
                                          <td>{scenario.packages}</td>
                                          <td>
                                            {scenario.grossComplete
                                              ? num(scenario.knownGrossKg, "kg")
                                              : t("Incomplet", "Incomplete")}
                                          </td>
                                          <td>
                                            {num(scenario.volumeM3, "m³")}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </>
                            ) : (
                              <p>
                                {t(
                                  "Aucune couverture complète démontrée.",
                                  "No complete coverage demonstrated.",
                                )}
                              </p>
                            )}
                            {comparison.rejected.length > 0 && (
                              <small>
                                {t(
                                  "Configurations écartées",
                                  "Rejected configurations",
                                )}
                                :{" "}
                                {comparison.rejected
                                  .map(
                                    (item) =>
                                      `${item.configuration} · ${item.reason}`,
                                  )
                                  .join("; ")}
                              </small>
                            )}
                          </>
                        )}
                        <b>
                          {t(
                            "Simulation · une solution à la fois",
                            "Simulation · one option at a time",
                          )}
                        </b>
                        <table>
                          <thead>
                            <tr>
                              <th>{t("Solution", "Option")}</th>
                              <th>{t("Colis", "Packages")}</th>
                              <th>Volume</th>
                              <th>{gross}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {loads.map((r, i) => (
                              <tr key={i}>
                                <td>
                                  <button
                                    onClick={() =>
                                      setSim({
                                        ...sim,
                                        choice: packages[i].index,
                                      })
                                    }
                                  >
                                    {i === choice ? "✓ " : ""}
                                    {packages[i].label}
                                  </button>
                                </td>
                                <td>{r.count}</td>
                                <td>{num(r.cube, "m³")}</td>
                                <td>{num(r.gross, "kg")}</td>
                              </tr>
                            ))}
                            {(["cube", "gross"] as const).map((key) => {
                              const numbers = loads
                                .map((l) => l[key])
                                .filter((v): v is number => v !== null);
                              return (
                                <tr key={key}>
                                  <th>
                                    {key === "cube" ? "Volume" : gross} ·{" "}
                                    {numbers.length}/{packages.length}
                                  </th>
                                  <td colSpan={3}>
                                    {numbers.length >= 2
                                      ? "Min " +
                                        num(
                                          Math.min(...numbers),
                                          key === "cube" ? "m³" : "kg",
                                        ) +
                                        " · Max " +
                                        num(
                                          Math.max(...numbers),
                                          key === "cube" ? "m³" : "kg",
                                        )
                                      : "—"}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                ) : (
                  <small>
                    {t(
                      "Quantité entière de 1 à 9 999",
                      "Enter 1 to 9,999 whole units",
                    )}
                  </small>
                )}
              </details>
            </>
          )}
        </>
      )}
      <details open={digital || !calc}>
        <summary>
          {t("Valeur et devise", "Value and currency")}
          {!digital && " · " + price(1)}
        </summary>
        {editing ? (
          <div className="freight-line controls">
            <label>
              {val}
              <input
                inputMode="decimal"
                value={f.amount}
                placeholder="—"
                onChange={(ev) => patch({ amount: ev.target.value })}
              />
            </label>
            <label>
              {t("Devise", "Currency")}
              <select
                value={f.currency}
                onChange={(ev) => patch({ currency: ev.target.value })}
              >
                {["EUR", "USD", "GBP", "CHF", "CAD"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <b>{price(1)}</b>
        )}
        <small>
          {t(
            "Valeur indicative pour les documents · sans conversion ni certification douanière.",
            "Reference value for documents · no conversion or customs certification.",
          )}
        </small>
        {!calc && (
          <div className="freight-line">
            {quantity}
            <b>
              {t("Total", "Total")} · {valid ? price(qty) : "—"}
            </b>
          </div>
        )}
      </details>
      {accessory ? (
        <details open>
          <summary>{t("Accessoire de", "Accessory of")}</summary>
          {editing ? (
            <select
              aria-label={t("Article associé", "Linked item")}
              value={f.accessoryOf}
              onChange={(ev) => patch({ accessoryOf: ev.target.value })}
            >
              <option value="">—</option>
              {articles.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          ) : (
            articles.find((a) => a.id === f.accessoryOf)?.name || "—"
          )}
        </details>
      ) : (
        <details>
          <summary>
            {t("Origine et douane", "Origin and customs")} · {f.origin || "—"} ·{" "}
            {f.tariff || t("À compléter", "Incomplete")}
          </summary>
          {editing ? (
            <>
              <div className="freight-line controls">
                <label>
                  {t("Pays d’origine", "Country of origin")}
                  <select
                    value={f.origin}
                    onChange={(ev) =>
                      patch({ origin: ev.target.value, verified: false })
                    }
                  >
                    <option value="">{t("Inconnu", "Unknown")}</option>
                    {countries.map((c) => (
                      <option value={c[0]} key={c[0]}>
                        {caption(c)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={f.variable}
                    onChange={(ev) =>
                      patch({ variable: ev.target.checked, verified: false })
                    }
                  />
                  {t("Origine variable", "Variable origin")}
                </label>
              </div>
              <div className="freight-grid">
                <label>
                  {t("Nomenclature", "Classification")}
                  <select
                    value={f.system}
                    onChange={(ev) =>
                      patch({
                        system: ev.target.value as typeof f.system,
                        verified: false,
                      })
                    }
                  >
                    {["SH", "NC", "TARIC"].map((x, i) => (
                      <option key={x} value={x}>
                        {x} · {6 + i * 2}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Code douanier", "Customs code")}
                  <input
                    inputMode="numeric"
                    value={f.tariff}
                    onChange={(ev) =>
                      patch({ tariff: ev.target.value, verified: false })
                    }
                  />
                </label>
                <label>
                  {t("Édition", "Edition")}
                  <input
                    value={f.edition}
                    onChange={(ev) =>
                      patch({ edition: ev.target.value, verified: false })
                    }
                  />
                </label>
              </div>
              <label>
                {t("Justificatif", "Evidence")}
                <input
                  value={f.source}
                  onChange={(ev) =>
                    patch({ source: ev.target.value, verified: false })
                  }
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  disabled={
                    !f.origin || !f.tariff || !f.source.trim() || !!f.variable
                  }
                  checked={f.verified}
                  onChange={(ev) => patch({ verified: ev.target.checked })}
                />
                {t("Vérification manuelle", "Manual review")}
              </label>
            </>
          ) : (
            <p>
              {country ? caption(country) : "—"} ·{" "}
              {f.variable ? t("Origine variable", "Variable origin") : ""}{" "}
              {f.system} {f.tariff || "—"} {f.edition} ·{" "}
              {f.verified
                ? t("Vérifié", "Verified")
                : t("À vérifier", "Pending review")}{" "}
              {f.source}
            </p>
          )}
        </details>
      )}
    </div>
  );
}
