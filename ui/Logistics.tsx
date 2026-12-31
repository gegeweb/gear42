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
import "./logistics.css";

export function Logistics({
  packing: packages,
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
}: {
  packing: {
    index: number;
    capacity: number;
    label: string;
    tare: number | null;
    litres: number;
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
  articles: { id: string; name: string }[];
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
  const choice = Math.max(
    0,
    packages.findIndex(
      (p) => p.index === (sim.choice < 0 ? f.principal : sim.choice),
    ),
  );
  const loads = packages.map((p) => shipment(p.index, qty, kg, p.capacity)),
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
  const calc = packages.length > 0 && speaker && !box && !digital && !split;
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
                      aria-pressed={p.index === f.principal}
                      onClick={() => {
                        patch({ principal: p.index });
                        setSim({ ...sim, choice: -1 });
                      }}
                    >
                      {p.index === f.principal ? "★" : "☆"}
                    </button>
                    <div>
                      <b>{p.label}</b>
                      <small>
                        {t("Capacité", "Capacity")} {p.capacity} ·{" "}
                        {num(p.litres / 1000, "m³")}
                      </small>
                    </div>
                    <span>
                      {p.tare === null
                        ? t("Plein · 56,5 kg", "Full · 56.5 kg")
                        : t("Tare", "Tare") + " " + num(p.tare, "kg")}
                    </span>
                  </div>
                ))}
                <small>
                  {t(
                    "Solo et Quad sont fictifs. La pesée du FLY concerne deux X8 de 12 kg avec lyres. Tare et chargement partiel à préciser.",
                    "Solo and Quad are fictional. FLY weight applies to two 12 kg X8 units with brackets. Tare and partial load unknown.",
                  )}
                </small>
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
                          {p.index === f.principal ? "★ " : ""}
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
                            "Démo sur une référence. Optimisation combinée prévue en 0.4.",
                            "Single-item demo. Combined optimisation planned for 0.4.",
                          )}
                        </small>
                      </div>
                    )}
                    {sim.advanced && (
                      <div className="compare">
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
                      patch({ system: ev.target.value, verified: false })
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
