import React, { useState } from "react";
import type { Snapshot } from "../desktop/service";
import type { Definition } from "../desktop/dictionary";
import {
  count,
  evaluate,
  formatMeasure,
  formatNumber,
  forms,
  type Measure,
  type Unit,
} from "../desktop/measures";

type Translate = (fr: string, en: string) => string;
function quantities(units: Unit[], en: boolean) {
  return units
    .filter((u) => u.reference)
    .map((u) => (
      <option key={u.id} value={u.quantity}>
        {en ? u.en : u.name} · {u.symbol}
      </option>
    ));
}
export function Units({
  catalog: c,
  saved,
}: {
  catalog: Snapshot;
  saved: (s: Snapshot) => void;
}) {
  const en = c.locale === "en",
    t: Translate = (fr, english) => (en ? english : fr);
  const units = c.directory.units;
  const [quantity, choose] = useState(units[0].quantity),
    [symbol, setSymbol] = useState(""),
    [name, setName] = useState(""),
    [english, setEnglish] = useState(""),
    [factor, setFactor] = useState("1"),
    [offset, setOffset] = useState("0"),
    [message, notify] = useState(""),
    [busy, wait] = useState(false);
  const selected = units.filter((u) => u.quantity === quantity),
    ref = selected.find((u) => u.reference);
  function reset(q: string) {
    choose(q);
    setSymbol("");
    setName("");
    setEnglish("");
    setFactor("1");
    setOffset("0");
    notify("");
  }
  async function create() {
    wait(true);
    try {
      const next = await window.gear.manage({
        section: "unit",
        catalog: c.id,
        token: c.token,
        quantity,
        name,
        en: english,
        symbol,
        factor,
        offset,
      });
      saved(next);
      reset(
        quantity ||
          next.directory.units.find(
            (u) => !units.some((old) => old.id === u.id),
          )!.quantity,
      );
      notify(t("Enregistré", "Saved"));
    } catch {
      notify(
        t(
          "Vérifiez le symbole, le facteur positif et le décalage.",
          "Check the symbol, positive factor and offset.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="registry-body">
      <div className="registry-list">
        <label>
          {t("Grandeur", "Quantity")}
          <select
            disabled={busy}
            value={quantity}
            onChange={(ev) => reset(ev.target.value)}
          >
            {quantities(units, en)}
            <option value="">
              {t("+ Nouvelle grandeur", "+ New quantity")}
            </option>
          </select>
        </label>
        {selected.map((u) => (
          <div key={u.id}>
            <strong>{u.symbol}</strong> ·{" "}
            {u.reference
              ? t("Référence", "Reference")
              : "× " +
                u.factor +
                (u.offset !== "0" ? " + (" + u.offset + ")" : "")}{" "}
            <small>
              {u.standard
                ? t("Normalisée", "Standard")
                : t("Personnalisée", "Custom")}
            </small>
          </div>
        ))}
      </div>
      <fieldset disabled={busy}>
        {!quantity && (
          <>
            <label>
              {t("Grandeur en français", "Quantity in French")}
              <input value={name} onChange={(ev) => setName(ev.target.value)} />
            </label>
            <label>
              {t("Grandeur en anglais", "Quantity in English")}
              <input
                value={english}
                onChange={(ev) => setEnglish(ev.target.value)}
              />
            </label>
          </>
        )}
        {ref?.mode === "log" ? (
          <small>
            {t(
              "Échelle logarithmique sans conversion directe.",
              "Logarithmic scale without direct conversion.",
            )}
          </small>
        ) : (
          <>
            <label>
              {quantity
                ? t("Symbole personnalisé", "Custom symbol")
                : t("Symbole de référence", "Reference symbol")}
              <input
                value={symbol}
                onChange={(ev) => setSymbol(ev.target.value)}
              />
            </label>
            {ref && (
              <>
                <label>
                  {t("Facteur vers", "Factor to")} {ref.symbol}
                  <input
                    value={factor}
                    onChange={(ev) => setFactor(ev.target.value)}
                  />
                </label>
                <label>
                  {t("Décalage", "Offset")} ({ref.symbol})
                  <input
                    value={offset}
                    onChange={(ev) => setOffset(ev.target.value)}
                  />
                </label>
                <small>
                  {t(
                    "Référence = saisie × facteur + décalage. Décimaux ou fractions, par exemple 5/9.",
                    "Reference = input × factor + offset. Decimals or fractions such as 5/9.",
                  )}
                </small>
              </>
            )}
            <small>
              {t(
                "Les coefficients enregistrés sont immuables.",
                "Saved coefficients are immutable.",
              )}
            </small>
            <button
              disabled={!symbol.trim() || (!quantity && !name.trim())}
              onClick={create}
            >
              {quantity
                ? t("Ajouter l’unité", "Add unit")
                : t("Créer la grandeur", "Create quantity")}
            </button>
          </>
        )}
        <small role="status">{message}</small>
      </fieldset>
    </div>
  );
}

export function NumericSettings({
  e,
  patch,
  c,
}: {
  e: Definition;
  patch: (v: Partial<Definition>) => void;
  c: Snapshot;
}) {
  const en = c.locale === "en",
    t: Translate = (fr, english) => (en ? english : fr);
  const units = c.directory.units,
    available = units.filter((u) => u.quantity === e.quantity);
  const ref = available.find((u) => u.reference);
  const names = en
    ? [
        "Declared value",
        "Approximation",
        "Strict threshold",
        "Inclusive threshold",
        "Range",
        "Tolerance",
      ]
    : [
        "Valeur déclarée",
        "Approximation",
        "Seuil strict",
        "Seuil inclusif",
        "Plage",
        "Tolérance",
      ];
  return (
    <>
      <label>
        {t("Grandeur", "Quantity")}
        <select
          value={e.quantity}
          onChange={(ev) =>
            patch({ quantity: ev.target.value, delta: false, min: "", max: "" })
          }
        >
          <option value="">{t("Sans unité", "Unitless")}</option>
          {quantities(units, en)}
        </select>
      </label>
      {ref?.mode === "temperature" && (
        <label className="dict-check">
          <input
            type="checkbox"
            checked={e.delta}
            onChange={(ev) => patch({ delta: ev.target.checked })}
          />
          {t("Écart de température", "Temperature difference")}
        </label>
      )}
      <label>
        {t("Forme numérique", "Numeric form")}
        <select
          value={e.form}
          onChange={(ev) => patch({ form: ev.target.value })}
        >
          {forms.map((form, i) => (
            <option value={form} key={form}>
              {names[i]}
            </option>
          ))}
          {e.form === "comparison" && (
            <option value="comparison">{t("Comparaison", "Comparison")}</option>
          )}
        </select>
      </label>
      <div className="measure-row">
        {(["min", "max"] as const).map((k) => (
          <label key={k}>
            {k === "min" ? "Minimum" : "Maximum"} {ref?.symbol}
            <input
              value={e[k]}
              onChange={(ev) => patch({ [k]: ev.target.value })}
            />
          </label>
        ))}
      </div>
      <label>
        {t("Décimales affichées au maximum", "Maximum displayed decimals")}
        <input
          type="number"
          min={0}
          max={34}
          value={e.digits}
          onChange={(ev) => patch({ digits: Number(ev.target.value) })}
        />
      </label>
      <Preview
        key={JSON.stringify([e.id, e.form, e.quantity, e.delta])}
        e={e}
        units={available}
        locale={c.locale}
        t={t}
      />
    </>
  );
}

function Preview({
  e,
  units,
  locale,
  t,
}: {
  e: Definition;
  units: Unit[];
  locale: "fr" | "en";
  t: Translate;
}) {
  const [text, enter] = useState(""),
    [end, finish] = useState(""),
    [minus, lower] = useState(""),
    [plus, upper] = useState("");
  const [source, from] = useState(0),
    [second, to] = useState(0),
    [target, show] = useState(0);
  const [openLow, excludeLow] = useState(false),
    [openHigh, excludeHigh] = useState(false),
    [relative, percent] = useState(false),
    [asymmetric, split] = useState(false),
    [greater, invert] = useState(false);
  const unit = units[source] ?? count,
    display = units[target] ?? count;
  const select = (title: string, value: number, set: (n: number) => void) =>
    units.length > 0 && (
      <label>
        {title}
        <select value={value} onChange={(ev) => set(+ev.target.value)}>
          {units.map((u, i) => (
            <option key={u.id} value={i}>
              {u.symbol}
            </option>
          ))}
        </select>
      </label>
    );
  const toggle = (title: string, value: boolean, set: (b: boolean) => void) => (
    <label className="dict-check">
      <input
        type="checkbox"
        checked={value}
        onChange={(ev) => set(ev.target.checked)}
      />
      {title}
    </label>
  );
  const threshold = ["strict", "inclusive", "comparison"].includes(e.form);
  let output = "",
    bad = false;
  try {
    const data = { text, unit };
    const m: Measure =
      e.form === "range"
        ? {
            ...data,
            op: "range",
            end: { text: end, unit: units[second] ?? count },
            openLow,
            openHigh,
          }
        : e.form === "tolerance"
          ? {
              ...data,
              op: "tolerance",
              relative,
              minus,
              plus: asymmetric ? plus : undefined,
            }
          : {
              ...data,
              op:
                e.form === "approx"
                  ? "≈"
                  : threshold
                    ? e.form === "inclusive"
                      ? greater
                        ? "≥"
                        : "≤"
                      : greater
                        ? ">"
                        : "<"
                    : "=",
            };
    const v = evaluate(m, { ...e, integer: e.kind === "integer" });
    output = formatMeasure(v, display, locale, e.digits);
    if (e.form === "tolerance")
      output +=
        " · [" +
        formatNumber(v.low!, locale, e.digits) +
        " ; " +
        formatNumber(v.high!, locale, e.digits) +
        "] " +
        (units[0]?.symbol ?? "");
  } catch {
    bad = true;
  }
  return (
    <details className="measure-preview">
      <summary>{t("Essayer la mesure", "Try a measurement")}</summary>
      <small>
        {t(
          "Simulation sans écriture sur la fiche.",
          "Preview only. Item data is unchanged.",
        )}
      </small>
      {threshold &&
        toggle(t("Seuil inférieur", "Lower threshold"), greater, invert)}
      <div className="measure-row">
        <label>
          {e.form === "range"
            ? t("Borne basse", "Lower bound")
            : t("Valeur", "Value")}
          <input value={text} onChange={(ev) => enter(ev.target.value)} />
        </label>
        {select(t("Unité de saisie", "Input unit"), source, from)}
      </div>
      {e.form === "range" && (
        <>
          <div className="measure-row">
            <label>
              {t("Borne haute", "Upper bound")}
              <input value={end} onChange={(ev) => finish(ev.target.value)} />
            </label>
            {select(t("Unité haute", "Upper unit"), second, to)}
          </div>
          {toggle(
            t("Exclure la borne basse", "Exclude lower bound"),
            openLow,
            excludeLow,
          )}
          {toggle(
            t("Exclure la borne haute", "Exclude upper bound"),
            openHigh,
            excludeHigh,
          )}
        </>
      )}
      {e.form === "tolerance" && (
        <>
          {unit.mode !== "log" &&
            (unit.mode !== "temperature" || e.delta) &&
            toggle(
              t("Écarts relatifs (%)", "Relative deviations (%)"),
              relative,
              percent,
            )}
          {toggle(t("Asymétrique", "Asymmetric"), asymmetric, split)}
          <div className="measure-row">
            <label>
              {asymmetric ? "−" : "±"} {relative ? "%" : unit.symbol}
              <input value={minus} onChange={(ev) => lower(ev.target.value)} />
            </label>
            {asymmetric && (
              <label>
                + {relative ? "%" : unit.symbol}
                <input value={plus} onChange={(ev) => upper(ev.target.value)} />
              </label>
            )}
          </div>
        </>
      )}
      {select(t("Convertir en", "Convert to"), target, show)}
      {text && (
        <output>
          {bad
            ? t(
                "Saisie incomplète ou hors limites. Vérifiez le type et les bornes.",
                "Incomplete or invalid input. Check type and bounds.",
              )
            : output}
        </output>
      )}
      {units.length > 1 && source !== target && (
        <button onClick={() => from(target)}>
          {t("Corriger l’unité", "Correct unit")} · {unit.symbol} →{" "}
          {display.symbol}
        </button>
      )}
    </details>
  );
}
