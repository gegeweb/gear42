import { assess, stats } from "./calculations";
import { publicValues } from "./public-values";
import { evaluate, formatMeasure } from "./measures";
import { renderRow, scale, present } from "./answers";
import { fieldIds } from "./presentation";
import { html, escape } from "./document-render";
import type { Photo, Snapshot, Locale } from "./service";

export type Publication = {
  layout: "summary" | "detail";
  mode: "standard" | "strict";
  confirmed: boolean;
  imageId: string;
};
export type SheetRequest = {
  publication?: Publication;
  illustration?: "auto" | "required" | "none";
  revision: number;
  token: string;
  lang: Locale;
};
export function internalSheet(
  c: Snapshot,
  id: string,
  request: SheetRequest,
  load: (p: Photo) => string | undefined = (p) => c.thumbnails?.[p.id],
) {
  const a = c.articles.find((v) => v.id === id);
  const { lang, revision, token } = request;
  if (
    !a?.identification ||
    revision !== a.revision ||
    token !== c.token ||
    !["fr", "en"].includes(lang)
  )
    throw Error("Stale sheet");
  const image =
    request.illustration !== "none" && a.image?.rights === "allowed"
      ? load(a.image)
      : undefined;
  const pub = request.publication,
    summary = pub?.layout === "summary";
  if (
    pub &&
    (!["summary", "detail"].includes(pub.layout) ||
      !["strict", "standard"].includes(pub.mode) ||
      !["auto", "none", "required"].includes(request.illustration ?? "auto"))
  )
    throw Error("Invalid publication");
  if (!pub && !image && request.illustration === "required")
    throw Error("Authorized image required");
  const d = a.identification,
    dir = c.directory,
    en = lang === "en",
    t = (fr: string, english: string) => (en ? english : fr);
  const { rows, retained } = assess(
    dir,
    a,
    d.family,
    a.answers ?? [],
    {},
    a.impedanceMeta,
  );
  const active =
    d.kind === 4
      ? []
      : rows.filter(
          (r) => r.state === "active" && r.values.requirement !== "na",
        );
  const measure = (key: keyof typeof fieldIds) =>
    active.some((r) => r.property.id === fieldIds[key]) ? a[key] : null;
  const values = {
    technical: publicValues(dir, active, retained),
    impedance: measure("impedance"),
    net_kg: d.kind === 4 ? null : a.net_kg,
  };
  const missing: string[] = [];
  const p = a.presentation;
  const warnings: string[] = [];
  const fallback: string[] = [],
    blockers: { tab: string; message: string; property?: string }[] = [];
  const block = (tab: string, message: string, property?: string) =>
    blockers.push({ tab, message, property });
  const choose = <T>(
    v: import("./presentation").Localized<T>,
    label: string,
  ) => {
    if (!en) return v.fr;
    if (!pub) return v.en || v.fr;
    if (v.en && v.confirmed && v.sourceRevision === v.revision) return v.en;
    if (v.fr) fallback.push(label);
    return v.fr;
  };
  const short = choose(p.short, t("Description courte", "Short description"));
  const body = summary
    ? null
    : choose(p.detail, t("Description détaillée", "Detailed description"));
  const detail = html(body, en && body === p.detail.en ? "en" : "fr", {
    values,
    missing,
  });
  const uses = summary
    ? []
    : p.uses
        .map((u, i) => choose(u.label, t("Usage ", "Use ") + (i + 1)))
        .filter(Boolean);
  const associations = pub
    ? c.relationships.flatMap((relation) => {
        if (relation.removed || ![0, 4].includes(relation.type)) return [];
        const outgoing = relation.from === id;
        if (!outgoing && relation.to !== id) return [];
        if (outgoing ? !relation.publish : !relation.inverse) return [];
        const targetId = outgoing ? relation.to : relation.from;
        const target = c.articles.find((article) => article.id === targetId);
        if (
          d.archived ||
          d.review !== 2 ||
          !target?.identification ||
          target.identification.archived ||
          target.identification.review !== 2
        )
          return [];
        const targetName =
          (en && target.identification.translation) || target.name;
        return [
          {
            label:
              relation.type === 0
                ? t(
                    outgoing ? "Accessoire" : "Accessoire de",
                    outgoing ? "Accessory" : "Accessory of",
                  )
                : t(
                    outgoing ? "Conditionnement" : "Transporte",
                    outgoing ? "Packed in" : "Carries",
                  ),
            code: target.code,
            name: targetName,
            capacity: relation.type === 4 && outgoing ? relation.qty : null,
          },
        ];
      })
    : [];
  const plannerLines: string[] = [];
  const planner = a.plannerProfile;
  if (planner) {
    for (const line of planner.composition) {
      const target = c.articles.find((item) => item.id === line.article);
      const allowed =
        !pub ||
        (line.publish &&
          d.review === 2 &&
          !d.archived &&
          target?.identification?.review === 2 &&
          !target.identification.archived);
      if (allowed && target)
        plannerLines.push(
          `${line.quantity} × ${target.code} · ${(en && target.identification?.translation) || target.name} · ${line.role}${line.compartment ? ` · ${line.compartment}` : ""}`,
        );
    }
    for (const requirement of planner.requirements) {
      const candidates = requirement.candidates.map((candidate) => ({
        candidate,
        target: c.articles.find((item) => item.id === candidate.article),
      }));
      const allowed =
        !pub ||
        (requirement.publish &&
          d.review === 2 &&
          !d.archived &&
          candidates.length > 0 &&
          candidates.every(
            ({ target }) =>
              target?.identification?.review === 2 &&
              !target.identification.archived,
          ));
      if (allowed)
        plannerLines.push(
          `${t("Besoin", "Requirement")} · ${requirement.name}${requirement.condition ? ` · ${requirement.condition}` : ""} · ${requirement.quantity} ${requirement.per} · ${candidates.map(({ candidate, target }) => `${target?.code ?? candidate.article} (${candidate.capacity ?? "?"}/${candidate.mode})`).join(", ")}`,
        );
    }
    for (const assessment of planner.compatibilityAssessments) {
      const target = c.articles.find((item) => item.id === assessment.peer);
      const currentRules = Object.entries(assessment.ruleRevisions).every(
        ([id, revision]) =>
          planner.compatibilityRules.find((rule) => rule.id === id)
            ?.revision === revision,
      );
      const current =
        assessment.reviewed &&
        currentRules &&
        assessment.leftRevision === a.revision &&
        assessment.rightRevision === target?.revision;
      const allowed =
        !pub ||
        (assessment.publish &&
          current &&
          d.review === 2 &&
          !d.archived &&
          target?.identification?.review === 2 &&
          !target.identification.archived &&
          ["Compatible", "Sous conditions"].includes(assessment.outcome));
      if (allowed && target)
        plannerLines.push(
          `${t("Compatibilité", "Compatibility")} · ${assessment.scope} · ${target.code} · ${assessment.outcome}${current ? "" : ` · ${t("à réexaminer", "needs review")}`}`,
        );
    }
  }
  for (const config of a.logisticsProfile?.configurations ?? []) {
    const contentsValid = config.contents.every((line) => {
      const target = c.articles.find((item) => item.id === line.article);
      return (
        target?.identification?.review === 2 && !target.identification.archived
      );
    });
    const allowed =
      !pub ||
      (config.publish &&
        config.status === "confirmed" &&
        d.review === 2 &&
        !d.archived &&
        contentsValid);
    if (!allowed) continue;
    const weighing = [...config.weighings]
      .reverse()
      .find((item) => item.configRevision === config.revision);
    plannerLines.push(
      `${t("Configuration", "Configuration")} · ${config.name} · ${config.contents.map((line) => `${line.quantity} × ${c.articles.find((item) => item.id === line.article)?.code ?? line.article} (${line.role}${line.compartment ? ", " + line.compartment : ""})`).join(", ")} · ${weighing ? t("Pesée", "Weighed") + " " + weighing.grossKg + " kg" : t("Brut non pesé", "Not weighed")}`,
    );
  }
  if (pub) {
    if (d.archived || d.review !== 2)
      block(
        "identity",
        d.archived
          ? t("Fiche archivée", "Archived item")
          : t("Validation de la fiche requise", "Item validation required"),
      );
    if (!image && request.illustration === "required")
      block(
        "image",
        t(
          "Image disponible et autorisée requise",
          "Available authorized image required",
        ),
      );
    if (!summary && p.unsupported)
      block(
        "description",
        t("Description non prise en charge", "Unsupported description"),
      );
    for (const label of missing)
      block("description", t("Champ manquant · ", "Missing field · ") + label);
    if (en && !d.translation.trim()) fallback.push(t("Désignation", "Name"));
  }
  if (p.unsupported)
    warnings.push(
      t("Description non prise en charge", "Unsupported description"),
    );
  if (
    en &&
    [p.short, p.detail, ...p.uses.map((u) => u.label)].some(
      (v) => v.fr && (!v.en || !v.confirmed || v.sourceRevision !== v.revision),
    )
  )
    warnings.push(t("Traduction à contrôler", "Translation needs review"));
  const specs = active.flatMap((r) => {
    const prop = r.property,
      key = prop.id,
      name = (en && prop.en) || prop.name;
    if (r.issues.length) warnings.push(name);
    const group = dir.dictionary.find((g) => g.id === r.values.group);
    const base = {
      property: key,
      name,
      group: group ? (en && group.en) || group.name : "",
      kpi:
        r.values.kpi ||
        (key === fieldIds.impedance &&
          !r.origins.kpi &&
          (a.code === "DEMO-001" || d.history.includes("DEMO-001"))),
    };
    const v =
      key === fieldIds.impedance
        ? values.impedance
        : key === fieldIds.net_kg
          ? values.net_kg
          : null;
    if (v !== null) {
      const text =
        key === fieldIds.impedance && r.values.unit
          ? formatMeasure(
              evaluate({ text: String(v), unit: scale(dir, prop), op: "=" }),
              scale(dir, prop, r.values.unit),
              lang,
              12,
            )
          : v.toLocaleString(lang, { maximumSignificantDigits: 15 }) +
            (key === fieldIds.impedance ? " Ω" : " kg");
      return [{ ...base, id: key, cells: [key], text }];
    }
    return retained
      .filter((row) => row.property === key)
      .map((row) => ({
        ...base,
        id: row.id,
        cells: row.cells.map((cell) => cell.id),
        text: renderRow(dir, row, en, r.values.unit),
      }))
      .filter((row) => row.text);
  });
  if (
    values.net_kg !== null &&
    !specs.some((r) => r.property === fieldIds.net_kg)
  ) {
    const key = fieldIds.net_kg;
    specs.push({
      property: key,
      id: key,
      cells: [key],
      name:
        d.kind === 2
          ? t("Poids à vide", "Tare weight")
          : t("Poids net", "Net weight"),
      group: "",
      kpi: true,
      text:
        values.net_kg.toLocaleString(lang, { maximumSignificantDigits: 15 }) +
        " kg",
    });
  }
  if (d.kind !== 4 && a.physical?.dimensions.some((value) => value !== null)) {
    const unit = d.kind === 2 ? "cm" : "mm";
    specs.unshift({
      property: "physical_dimensions",
      id: "physical_dimensions",
      cells: [],
      name: t("Dimensions (L × H × P)", "Dimensions (W × H × D)"),
      group: "",
      kpi: false,
      text:
        a.physical.dimensions
          .map((value) =>
            value === null
              ? "—"
              : (d.kind === 2 ? value / 10 : value).toLocaleString(lang, {
                  maximumSignificantDigits: 12,
                }),
          )
          .join(" × ") +
        " " +
        unit,
    });
  }
  const visible = summary ? specs.filter((r) => r.kpi).slice(0, 4) : specs;
  const checks: string[] = [];
  if (pub)
    for (const r of active) {
      const key = r.property.id,
        name = (en && r.property.en) || r.property.name;
      const list = retained.filter((v) => v.property === key);
      const pending =
        key === fieldIds.impedance
          ? r.count && a.impedanceMeta?.verification === "pending"
          : list.some(
              (v) =>
                v.meta?.verification === "pending" ||
                v.cells.some(
                  (cell) =>
                    present(cell) && cell.meta?.verification === "pending",
                ),
            );
      const verify =
        pending ||
        r.issues.some((i) =>
          ["proof", "review", "conflict", "override"].includes(i),
        );
      if (verify) checks.push(name);
      if (verify || r.issues.length)
        block(
          "technical",
          name +
            " · " +
            (verify
              ? t(
                  "Vérifier la valeur et ses preuves",
                  "Check value and evidence",
                )
              : t("Valeur manquante ou invalide", "Missing or invalid value")),
          key,
        );
      if (!en || !visible.some((row) => row.property === key)) continue;
      const group = dir.dictionary.find((g) => g.id === r.values.group);
      if (!r.property.en || (!summary && group && !group.en))
        fallback.push(name);
      for (const row of list.filter((v) => visible.some((s) => s.id === v.id)))
        for (const cell of row.cells.filter(present)) {
          const def = dir.dictionary.find((p) => p.id === cell.property),
            role = r.property.policy.roles.find((x) => x.id === cell.role);
          const option = dir.dictionary.find((o) => o.id === cell.text);
          if (
            (role && !role.en) ||
            (def?.translatable && !cell.en) ||
            (def?.kind === "choice" &&
              !dir.dictionary.find(
                (o) => o.id === (option?.merged || cell.text),
              )?.en)
          )
            fallback.push(name);
        }
    }
  return {
    id,
    publication: !!pub,
    summary,
    blockers,
    checks,
    completion: stats(active),
    fallback: [...new Set(fallback)],
    image,
    credit: image ? a.image!.credit : "",
    revision,
    lang,
    code: a.code,
    reference: d.reference,
    brand: d.brand,
    model: d.model,
    name: (en && d.translation) || a.name,
    status: d.archived
      ? t("Archivé", "Archived")
      : t(
          ["Brouillon", "À vérifier", "Validé"][d.review],
          ["Draft", "Pending review", "Validated"][d.review],
        ),
    short,
    detail,
    uses,
    associations,
    plannerLines,
    specs: visible,
    warnings: pub ? [] : [...new Set([...warnings, ...missing])],
  };
}
export type InternalSheet = ReturnType<typeof internalSheet>;
export function publishable(s: InternalSheet, p: Publication) {
  return (
    s.publication &&
    !s.blockers.length &&
    (!s.fallback.length || (p.mode === "standard" && p.confirmed === true))
  );
}
export function sheetHTML(s: InternalSheet) {
  const t = (fr: string, en: string) => (s.lang === "en" ? en : fr);
  const e = escape;
  const kpis = s.specs.filter((r) => r.kpi).slice(0, 4);
  return `<!doctype html><html lang="${s.lang}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>Gear42 · ${e(s.code)} · R${s.revision}</title><style>
 @page{size:A4;margin:18mm 17mm 19mm}
 *{box-sizing:border-box}body{margin:0 auto;max-width:176mm;color:#192e3c;font:10.5pt/1.48 Arial,sans-serif;overflow-wrap:anywhere}
  .facts{clear:both}header,footer,.facts{display:flex;align-items:center;justify-content:space-between;gap:12px}
 header{border-bottom:3px solid #11756c;padding-bottom:10px;font-size:15pt;font-weight:bold}
 header span{font-size:10pt;background:#fff0d6;color:#834100;padding:5px 11px}
 h1{font-size:23pt;line-height:1.15;margin:6px 0 12px}h2,h3{break-after:avoid;color:#10665e;font-size:12pt;margin:20px 0 6px}
 .eyebrow,footer,small{font-size:9pt;color:#435969}.eyebrow{margin-top:20px;font-weight:bold}
 .facts{align-items:stretch;flex-wrap:wrap;margin:18px 0}.facts div{background:#e8f4f1;padding:10px 12px;flex:1 1 115px;break-inside:avoid}
 strong{display:block;font-size:14pt;color:#105d58}p{margin:6px 0}table{width:100%;border-collapse:collapse;table-layout:fixed}td,th{text-align:left;vertical-align:top;padding:6px 8px;border-bottom:1px solid #d6e0e1}th{width:40%;font-weight:normal;color:#405666}tr{break-inside:avoid}a{color:inherit}aside{background:#fff3dd;padding:8px;margin-top:12px}footer{margin-top:24px;border-top:1px solid #8da3ad;padding-top:8px;break-inside:avoid}
 thead{display:table-header-group;break-inside:avoid}thead th{background:#e8f4f1;color:#105d58;font-weight:bold}td,th{overflow-wrap:anywhere}p{orphans:3;widows:3}.facts div{min-width:0}footer{clear:both}header.public span{background:#e8f4f1;color:#105d58}
 @media screen{body{padding:18px}} </style></head><body>
 <header class="${s.publication ? "public" : ""}">Gear42<span>${s.publication ? (s.summary ? t("FICHE PRODUIT", "PRODUCT SHEET") : t("FICHE TECHNIQUE", "TECHNICAL DATA SHEET")) : t("BROUILLON · USAGE INTERNE", "DRAFT · INTERNAL USE")}</span></header>
 <div class="eyebrow">${[s.brand, s.model, s.code].filter(Boolean).map(e).join("　/　")}</div>
 ${s.image ? `<figure style="float:right;margin:0 0 12px 16px;width:48mm;text-align:center;overflow-wrap:anywhere;break-inside:avoid"><img style="max-width:100%;max-height:42mm" src="${e(s.image)}"><figcaption>${e(s.credit)}</figcaption></figure>` : ""}
 <h1>${e(s.name)}</h1>
 <small>${t("Référence", "Reference")} ${e(s.reference)} · R${s.revision} · ${s.lang.toUpperCase()}${s.publication ? "" : ` · ${t("Statut de la fiche", "Item status")} — ${e(s.status)}`}</small>
 ${kpis.length ? `<div class="facts">${kpis.map((r) => `<div>${e(r.name)}<strong>${e(r.text)}</strong></div>`).join("")}</div>` : ""}
 ${s.short ? `<p><b>${e(s.short)}</b></p>` : ""}${s.detail}
 ${s.uses.length ? `<h2>${t("Applications et usages", "Applications and uses")}</h2>${s.uses.map(e).join(" · ")}` : ""}
 ${s.associations.length ? `<h2>${t("Associations", "Relationships")}</h2><table><tbody>${s.associations.map((r) => `<tr><th>${e(r.label)}</th><td>${e(r.name)} · ${e(r.code)}${r.capacity === null ? "" : ` · ${t("Capacité", "Capacity")} ${r.capacity}`}</td></tr>`).join("")}</tbody></table>` : ""}
 ${s.plannerLines.length ? `<h2>${t("Compatibilité, composition et transport", "Compatibility, composition and transport")}</h2><ul>${s.plannerLines.map((line) => `<li>${e(line)}</li>`).join("")}</ul>` : ""}
 ${!s.summary && s.specs.length ? `<h2>${t("Caractéristiques techniques", "Technical specifications")}</h2><table><thead><tr><th>${t("Propriété", "Property")}</th><th>${t("Valeur", "Value")}</th></tr></thead><tbody>${s.specs.map((r) => `<tr><th>${r.group ? e(r.group) + " · " : ""}${e(r.name)}</th><td>${e(r.text)}</td></tr>`).join("")}</tbody></table>` : ""}
 ${s.warnings.length ? `<aside>${t("À contrôler", "Check")} · ${s.warnings.map(e).join(", ")}</aside>` : ""}
 <footer>${s.publication ? [s.brand, s.model].filter(Boolean).map(e).join(" · ") : t("Document de travail · Ne pas diffuser", "Working document · Do not distribute")}<b>${e(s.code)} · R${s.revision}</b></footer></body></html>`;
}
