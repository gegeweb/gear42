// Rational arithmetic keeps comparisons independent of display precision.
export type Ratio = { n: bigint; d: bigint };
const zero = { n: 0n, d: 1n };
function ratio(n: bigint, d: bigint): Ratio {
  if (d <= 0n) throw Error("Invalid denominator");
  let a = n < 0n ? -n : n,
    b = d;
  while (b) {
    [a, b] = [b, a % b];
  }
  return { n: n / a, d: d / a };
}
export function decimal(input: string): Ratio {
  const text = input.trim();
  if (
    text.length > 100 ||
    !/^[-+]?(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d+)?$/.test(text)
  )
    throw Error("Invalid decimal");
  const [whole, fraction = ""] = text.replace(/\s/g, "").split(/[.,]/);
  return ratio(BigInt(whole + fraction), 10n ** BigInt(fraction.length));
}
export const add = (a: Ratio, b: Ratio) =>
  ratio(a.n * b.d + b.n * a.d, a.d * b.d);
const negate = (a: Ratio) => ({ ...a, n: -a.n });
export const mul = (a: Ratio, b: Ratio) => ratio(a.n * b.n, a.d * b.d);
export const divide = (a: Ratio, b: Ratio) => ratio(a.n * b.d, a.d * b.n);
export const compare = (a: Ratio, b: Ratio) => a.n * b.d - b.n * a.d;
export function coefficient(text: string) {
  const parts = text.split("/");
  if (parts.length > 2) throw Error("Invalid coefficient");
  return divide(decimal(parts[0]), decimal(parts[1] ?? "1"));
}
export function formatNumber(value: Ratio, locale: "fr" | "en", places = 6) {
  if (!Number.isInteger(places) || places < 0 || places > 34)
    throw Error("Invalid precision");
  const n = value.n < 0n ? -value.n : value.n;
  let scale = 10n ** BigInt(places);
  while (n && n * scale * 2n < value.d) {
    scale *= 10n;
    places++;
  }
  const rounded = (n * scale * 2n + value.d) / (2n * value.d);
  const tail = (rounded % scale)
    .toString()
    .padStart(places, "0")
    .replace(/0+$/, "");
  return (
    (value.n < 0n ? "-" : "") +
    (rounded / scale).toLocaleString(locale) +
    (tail ? (locale === "fr" ? "," : ".") + tail : "")
  );
}
export function formatLogisticsNumber(
  value: number | null,
  unit: string,
  locale: string,
) {
  if (value === null || !Number.isFinite(value)) return "—";
  if (unit === "m³") {
    if (value > 0 && value < 0.0005)
      return `<0${locale === "fr" ? "," : "."}001 ${unit}`;
    return (
      value.toLocaleString(locale, {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      }) + ` ${unit}`
    );
  }
  return (
    value.toLocaleString(locale, { maximumSignificantDigits: 9 }) + ` ${unit}`
  );
}
export type Scale = {
  quantity: string;
  symbol: string;
  factor: string;
  offset: string;
  mode: "linear" | "temperature" | "log";
};
export type Unit = Scale & {
  id: string;
  code: string;
  name: string;
  en: string;
  reference: boolean;
  standard: boolean;
};
export type UnitEdit = {
  section: "unit";
  catalog: string;
  token: string;
  quantity: string;
  name: string;
  en: string;
  symbol: string;
  factor: string;
  offset: string;
};
export const count: Scale = {
  quantity: "",
  symbol: "",
  factor: "1",
  offset: "0",
  mode: "linear",
};
function factor(unit: Scale) {
  const f = coefficient(unit.factor);
  if (f.n <= 0n) throw Error("Invalid factor");
  return f;
}
export function normalize(text: string, unit: Scale, delta = false) {
  return add(
    mul(decimal(text), factor(unit)),
    delta ? zero : coefficient(unit.offset),
  );
}
export function project(value: Ratio, unit: Scale, delta = false) {
  return divide(
    add(value, delta ? zero : negate(coefficient(unit.offset))),
    factor(unit),
  );
}
export function convert(text: string, from: Scale, to: Scale, delta = false) {
  if (from.quantity !== to.quantity) throw Error("Incompatible units");
  return project(normalize(text, from, delta), to, delta);
}
export const forms = [
  "single",
  "approx",
  "strict",
  "inclusive",
  "range",
  "tolerance",
] as const;
export type Form = (typeof forms)[number];
export type Reading = { text: string; unit: Scale };
export type Measure = Reading &
  (
    | { op: "=" | "≈" | "<" | "≤" | ">" | "≥" }
    | { op: "range"; end: Reading; openLow?: boolean; openHigh?: boolean }
    | { op: "tolerance"; relative: boolean; minus: string; plus?: string }
  );
export type Limits = {
  integer?: boolean;
  min?: string;
  max?: string;
  delta?: boolean;
  digits?: number;
};
export type Interval = {
  quantity: string;
  delta: boolean;
  low?: Ratio;
  high?: Ratio;
  openLow: boolean;
  openHigh: boolean;
  nominal?: Ratio;
  source: Measure;
};
export function checkLimits(l: Limits) {
  if (
    !Number.isInteger(l.digits ?? 0) ||
    (l.digits ?? 0) < 0 ||
    (l.digits ?? 0) > 34
  )
    throw Error("Invalid precision");
  const min = l.min ? decimal(l.min) : undefined,
    max = l.max ? decimal(l.max) : undefined;
  if (min && max && compare(min, max) > 0n) throw Error("Inverted limits");
  return { min, max };
}
export function evaluate(m: Measure, l: Limits = {}): Interval {
  const { min, max } = checkLimits(l);
  const delta = !!l.delta;
  function read(r: Reading) {
    if (r.unit.quantity !== m.unit.quantity) throw Error("Incompatible units");
    const value = normalize(r.text, r.unit, delta);
    if (l.integer && (decimal(r.text).d !== 1n || value.d !== 1n))
      throw Error("Integer required");
    return value;
  }
  const n = read(m);
  const result: Interval = {
    quantity: m.unit.quantity,
    delta,
    low: n,
    high: n,
    nominal: n,
    openLow: false,
    openHigh: false,
    source: m,
  };
  switch (m.op) {
    case "=":
    case "≈":
      break;
    case "<":
    case "≤":
      result.low = result.nominal = undefined;
      result.openHigh = m.op === "<";
      break;
    case ">":
    case "≥":
      result.high = result.nominal = undefined;
      result.openLow = m.op === ">";
      break;
    case "range":
      result.nominal = undefined;
      result.high = read(m.end);
      result.openLow = !!m.openLow;
      result.openHigh = !!m.openHigh;
      break;
    case "tolerance": {
      if (
        m.relative &&
        (!n.n ||
          m.unit.mode === "log" ||
          (m.unit.mode === "temperature" && !delta) ||
          (!delta && coefficient(m.unit.offset).n))
      )
        throw Error("Invalid relative tolerance");
      function deviation(text: string, relative: boolean) {
        const amount = decimal(text);
        if (amount.n < 0n) throw Error("Negative tolerance");
        return relative
          ? mul(n.n < 0n ? negate(n) : n, mul(amount, ratio(1n, 100n)))
          : normalize(text, m.unit, true);
      }
      result.low = add(n, negate(deviation(m.minus, m.relative)));
      result.high = add(n, deviation(m.plus ?? m.minus, m.relative));
      break;
    }
    default:
      throw Error("Unknown operator");
  }
  const { low, high, openLow, openHigh } = result;
  if (low && high) {
    const order = compare(low, high);
    if (
      order > 0n ||
      (!order && (openLow || openHigh)) ||
      (l.integer &&
        openLow &&
        openHigh &&
        compare(add(low, decimal("1")), high) >= 0n)
    )
      throw Error("Empty range");
  }
  if (
    (min && (!low || compare(low, min) < 0n)) ||
    (max && (!high || compare(high, max) > 0n))
  )
    throw Error("Outside limits");
  return result;
}
export function matches(
  a: Interval | null,
  b: Interval,
  mode: "nominal" | "covers" | "inside" | "overlap",
): boolean | null {
  if (!a) return false;
  if (a.quantity !== b.quantity || a.delta !== b.delta)
    throw Error("Incompatible quantities");
  if (mode === "nominal")
    return !!a.nominal && !!b.nominal && compare(a.nominal, b.nominal) === 0n;
  if (a.source.op === "≈" || b.source.op === "≈") return null;
  function before(x: Interval, y: Interval) {
    if (!x.high || !y.low) return false;
    const c = compare(x.high, y.low);
    return c < 0n || (!c && (x.openHigh || y.openLow));
  }
  if (mode === "overlap") return !before(a, b) && !before(b, a);
  const [x, y] = mode === "inside" ? [b, a] : [a, b];
  return (
    (!x.low ||
      (!!y.low &&
        (compare(x.low, y.low) < 0n ||
          (!compare(x.low, y.low) && (!x.openLow || y.openLow))))) &&
    (!x.high ||
      (!!y.high &&
        (compare(x.high, y.high) > 0n ||
          (!compare(x.high, y.high) && (!x.openHigh || y.openHigh)))))
  );
}
export function formatMeasure(
  v: Interval,
  target: Scale,
  locale: "fr" | "en",
  digits = 6,
) {
  if (target.quantity !== v.quantity) throw Error("Incompatible units");
  const suffix = target.symbol
    ? (target.symbol === "°" ? "" : "\u00a0") + target.symbol
    : "";
  const number = (r: Ratio, delta = v.delta) =>
    formatNumber(project(r, target, delta), locale, digits) + suffix;
  const m = v.source;
  if (m.op === "range")
    return (
      (v.openLow ? "(" : "[") +
      number(v.low!) +
      " ; " +
      number(v.high!) +
      (v.openHigh ? ")" : "]")
    );
  if (m.op === "tolerance") {
    const gap = (text: string) =>
      m.relative
        ? formatNumber(decimal(text), locale, digits) + " %"
        : number(normalize(text, m.unit, true), true);
    return (
      number(v.nominal!) +
      (m.plus === undefined
        ? " ± " + gap(m.minus)
        : " −" + gap(m.minus) + " / +" + gap(m.plus))
    );
  }
  return (m.op === "=" ? "" : m.op + " ") + number((v.low ?? v.high)!);
}

export type OriginalInput = { text: string; unitId: string };
export function referenceNumber(text: string, unit: Scale) {
  const r = normalize(text, unit);
  const value = Number(r.n) / Number(r.d);
  if (!Number.isFinite(value) || (!value && r.n)) throw Error("Out of range");
  return value;
}
