export const kinds = [
  ["Matériel", "Equipment"],
  ["Accessoire", "Accessory"],
  ["Conditionnement", "Packaging"],
  ["Ensemble", "Set"],
  ["Immatériel", "Intangible"],
];
export const countries = [
  ["FR", "FRA", "France", "France", "FR"],
  ["DE", "DEU", "Allemagne", "Germany", "UE"],
  ["ES", "ESP", "Espagne", "Spain", "UE"],
  ["IT", "ITA", "Italie", "Italy", "UE"],
  ["BE", "BEL", "Belgique", "Belgium", "UE"],
  ["GB", "GBR", "Royaume-Uni", "United Kingdom", "Other"],
  ["CH", "CHE", "Suisse", "Switzerland", "Other"],
  ["US", "USA", "États-Unis", "United States", "Other"],
  ["CN", "CHN", "Chine", "China", "Other"],
  ["JP", "JPN", "Japon", "Japan", "Other"],
];
export function freightDemo(speaker: boolean) {
  return {
    kind: 0,
    transport: speaker ? ["250", "424", "264"] : ["", "", ""],
    same: true,
    use: ["", "", ""],
    inside: ["", "", ""],
    usable: ["", "", ""],
    compartments: [] as string[],
    distributed: false,
    distributedReason: "",
    principal: 0,
    origin: "",
    variable: false,
    system: "SH",
    tariff: "",
    edition: "",
    source: "",
    verified: false,
    amount: "",
    currency: "EUR",
    accessoryOf: "",
  };
}
export type Freight = ReturnType<typeof freightDemo>;
export function decimal(raw: string) {
  if (!raw.trim()) return null;
  const n = Number(raw.replace(",", "."));
  return /^\d+([.,]\d+)?$/.test(raw.trim()) && Number.isFinite(n) ? n : NaN;
}
export function volume(cotes: string[]) {
  const numbers = cotes.map(decimal);
  if (!numbers.every((n) => n !== null && n > 0)) return null;
  const v = numbers.reduce<number>((x, y) => x * y!, 1) / 1e9;
  return Number.isFinite(v) ? v : null;
}
export function distributed(f: Freight) {
  return f.kind === 3 && f.distributed;
}
export function logisticsError(f: Freight, weight: string, validate: boolean) {
  if (
    f.amount &&
    (!/^\d+([.,]\d{1,2})?$/.test(f.amount) ||
      !Number.isSafeInteger(
        Math.round(Number(f.amount.replace(",", ".")) * 100),
      ))
  )
    return "amount";
  if (f.kind === 4) return "";
  const len = f.system === "SH" ? 6 : f.system === "NC" ? 8 : 10;
  if (f.tariff && (!/^\d+$/.test(f.tariff) || f.tariff.length !== len))
    return "tariff";
  if (!Number.isFinite(decimal(weight) ?? 0)) return "weight";
  if (distributed(f) && !f.distributedReason.trim()) return "reason";
  if (!distributed(f)) {
    const sets = [
      f.transport,
      ...(f.same ? [] : [f.use]),
      ...(f.kind === 2 ? [f.inside, f.usable] : []),
    ];
    if (sets.some((set) => set.some((x) => x && !(Number(decimal(x)) > 0))))
      return "size";
    if (
      f.kind === 2 &&
      f.transport.some((_, i) => {
        const a = Number(decimal(f.transport[i])),
          b = Number(decimal(f.inside[i])),
          c = Number(decimal(f.usable[i]));
        return (a && Math.max(b, c) > a) || (b && c > b);
      })
    )
      return "inside";
    if (validate && (volume(f.transport) === null || decimal(weight) === null))
      return "required";
  }
  return "";
}
export const packages = [
  { label: "FLY/X8X2+LYRES", capacity: 2, litres: 230.4, tare: null },
  { label: "Solo · Démo", capacity: 1, litres: 135, tare: 13 },
  { label: "Quad · Démo", capacity: 4, litres: 440, tare: 70 },
];
export function shipment(
  index: number,
  qty: number,
  kg: number | null,
  capacity = packages[index].capacity,
) {
  const p = packages[index],
    count = Math.ceil(qty / capacity),
    partial = qty % capacity;
  const net = kg !== null && Number.isFinite(kg) ? kg * qty : null;
  const gross =
    p.tare === null
      ? partial || capacity !== 2 || kg !== 12
        ? null
        : count * 56.5
      : net === null
        ? null
        : net + p.tare * count;
  return { count, partial, net, gross, cube: (p.litres * count) / 1000 };
}
