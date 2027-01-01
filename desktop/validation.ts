import type { Identification, Details } from "./service";
import type { Physical } from "./history";
import { validLink } from "./presentation";

export type IdentificationMode =
  "manufacturer" | "generic" | "internal" | "unknown" | "ambiguous";

export function identificationMode(
  d: Pick<Identification, "brandId" | "brandReason" | "skuReason">,
  has: (key: string) => boolean,
): IdentificationMode {
  if (d.brandId) return "manufacturer";
  const systemKey = (key: "generic" | "internal") =>
    key === "internal" ? "in_house" : "generic";
  const marked = (["generic", "internal"] as const).filter((key) =>
    has(systemKey(key)),
  );
  const reasons = [d.brandReason, d.skuReason].filter(
    (reason): reason is "generic" | "internal" =>
      (reason === "generic" || reason === "internal") && has(systemKey(reason)),
  );
  const explicit = [...new Set(reasons)];
  if (explicit.length === 1) return explicit[0];
  if (explicit.length > 1) return "ambiguous";
  if (marked.length === 1) return marked[0];
  if (marked.length > 1) return "ambiguous";
  return "unknown";
}

export function validSymbol(
  s: Identification["symbols"][number],
  reference: string,
) {
  if (!s.value.trim() || !s.format.trim()) return false;
  if (
    s.generated &&
    (!["QR", "QR Code", "Code 128"].includes(s.format) || s.value !== reference)
  )
    return false;
  if (s.format === "EAN-13")
    return (
      /^\d{13}$/.test(s.value) &&
      [...s.value].reduce((n, c, i) => n + Number(c) * (i % 2 ? 3 : 1), 0) %
        10 ===
        0
    );
  return s.format !== "Code 128" || /^[\x00-\x7f]+$/.test(s.value);
}
export function checkInput(
  data: Details,
  d: Identification,
  p: Physical,
  has: (key: string) => boolean,
  validating: boolean,
) {
  if (
    !data.name.trim() ||
    !d.code.trim() ||
    !d.family ||
    !Number.isInteger(d.review) ||
    d.review < 0 ||
    d.review > 2 ||
    !Number.isInteger(d.kind) ||
    d.kind < 0 ||
    d.kind > 4 ||
    !Number.isInteger(d.commercial) ||
    d.commercial < 0 ||
    d.commercial > 4
  )
    throw Error("Invalid identity");
  if ((d.brandId && d.brandReason) || (d.sku.trim() && d.skuReason))
    throw Error("Unexpected exemption");
  for (const reason of [d.brandReason, d.skuReason]) {
    if (
      !["", "generic", "internal", "none"].includes(reason) ||
      (reason === "generic" && !has("generic")) ||
      (reason === "internal" && !has("in_house"))
    )
      throw Error("Invalid exemption");
  }
  if (
    d.refs.some(
      (r) =>
        !r.value.trim() || !r.source.trim() || (r.url && !validLink(r.url)),
    )
  )
    throw Error("Invalid external reference");
  if (d.symbols.some((s) => !validSymbol(s, d.reference)))
    throw Error("Invalid symbol");
  if (
    p.dimensions.length !== 3 ||
    p.dimensions.some((x) => x !== null && (!Number.isFinite(x) || x <= 0))
  )
    throw Error("Invalid dimensions");
  const split = !!p.distributedReason.trim();
  if (split && d.kind !== 3) throw Error("Only kits can be split");
  const volume = p.dimensions.reduce<number>(
    (v, n) => v * ((n ?? 1) / 1000),
    1,
  );
  if (!Number.isFinite(volume) || volume <= 0) throw Error("Invalid volume");
  if (validating) {
    const mode = identificationMode(d, has);
    if (
      mode === "unknown" ||
      mode === "ambiguous" ||
      (mode === "manufacturer" && !d.sku.trim())
    )
      throw Error("Missing identity");
    if (
      d.kind === 0 &&
      (data.net_kg === null ||
        !Number.isFinite(data.net_kg) ||
        data.net_kg <= 0 ||
        p.dimensions.some((dimension) => dimension === null || dimension <= 0))
    )
      throw Error("Missing physical measurements");
  }
}
