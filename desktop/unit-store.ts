import { fieldIds } from "./presentation";
import type { DatabaseSync as DB } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { coefficient, type Scale, type Unit, type UnitEdit } from "./measures";

type Seed = [string, string, string, Record<string, string>, Scale["mode"]?];
// First symbol is the reference. The radian coefficient fixes π to 34 significant digits.
const seeds: Seed[] = [
  [
    "Longueur",
    "Length",
    "mm",
    { cm: "10", m: "1000", in: "25.4", ft: "304.8" },
  ],
  ["Surface", "Area", "m²", { "mm²": "0.000001", "cm²": "0.0001" }],
  ["Volume", "Volume", "m³", { "cm³": "0.000001", L: "0.001" }],
  ["Masse", "Mass", "kg", { g: "0.001", lb: "0.45359237" }],
  ["Durée", "Duration", "s", { ms: "0.001", min: "60", h: "3600" }],
  [
    "Fréquence",
    "Frequency",
    "Hz",
    { kHz: "1000", MHz: "1000000", GHz: "1000000000" },
  ],
  [
    "Angle plan",
    "Plane angle",
    "°",
    { rad: "180/3.141592653589793238462643383279503" },
  ],
  ["Température", "Temperature", "°C", { "°F": "5/9", K: "1" }, "temperature"],
  ["Température de couleur", "Colour temperature", "K", {}],
  ["Tension", "Voltage", "V", { mV: "0.001", kV: "1000" }],
  ["Courant", "Current", "A", { mA: "0.001" }],
  ["Puissance active", "Active power", "W", { mW: "0.001", kW: "1000" }],
  ["Puissance apparente", "Apparent power", "VA", { kVA: "1000" }],
  ["Impédance électrique", "Electrical impedance", "Ω", { kΩ: "1000" }],
  ["Pression acoustique", "Sound pressure level", "dB SPL", {}, "log"],
  ["Flux lumineux", "Luminous flux", "lm", {}],
  ["Éclairement", "Illuminance", "lx", {}],
  ["Pourcentage", "Percentage", "%", {}],
];
function cache(text: string) {
  const { n, d } = coefficient(text);
  const value = Number(n) / Number(d);
  if (!Number.isFinite(value) || (!value && n)) throw Error("Invalid scale");
  return value;
}
function insert(
  db: DB,
  quantity: string,
  id: string,
  symbol: string,
  factor: string,
  offset: string,
  mode: Scale["mode"],
  standard: boolean,
) {
  db.prepare("INSERT INTO unit VALUES(?,?,?,?)").run(
    id,
    quantity,
    symbol,
    symbol,
  );
  db.prepare(
    "INSERT INTO unit_label(unit_id,locale,label) VALUES(?,'fr',?),(?,'en',?)",
  ).run(id, symbol, id, symbol);
  db.prepare("INSERT INTO unit_conversion VALUES(?,1,?,?)").run(
    id,
    cache(factor),
    cache(offset),
  );
  db.prepare("INSERT INTO unit_scale VALUES(?,1,?,?,?,?)").run(
    id,
    factor,
    offset,
    +standard,
    mode,
  );
}
function quantityRow(
  db: DB,
  name: string,
  en: string,
  reference: string,
  mode: Scale["mode"],
  standard: boolean,
) {
  const quantity = randomUUID(),
    unit = randomUUID();
  db.prepare("INSERT INTO quantity VALUES(?,?)").run(quantity, unit);
  db.prepare(
    "INSERT INTO quantity_label(quantity_id,locale,label) VALUES(?,'fr',?),(?,'en',?)",
  ).run(quantity, name, quantity, en || name);
  insert(db, quantity, unit, reference, "1", "0", mode, standard);
  return quantity;
}
export function seedUnits(db: DB) {
  for (const [name, en, reference, units, mode = "linear"] of seeds) {
    const existing =
      reference === "kg" || reference === "Ω"
        ? db
            .prepare("SELECT quantity_id,id FROM unit WHERE code=?")
            .get(reference === "Ω" ? "ohm" : "kg")
        : undefined;
    const quantity = existing
      ? String(existing.quantity_id)
      : quantityRow(db, name, en, reference, mode, true);
    if (existing)
      db.prepare("INSERT INTO unit_scale VALUES(?,1,'1','0',1,'linear')").run(
        existing.id,
      );
    for (const [symbol, factor] of Object.entries(units)) {
      const offset =
        symbol === "°F" ? "-160/9" : symbol === "K" ? "-273.15" : "0";
      insert(db, quantity, randomUUID(), symbol, factor, offset, mode, true);
    }
  }
}
export function readUnits(db: DB): Unit[] {
  return db
    .prepare(
      `SELECT u.id,u.quantity_id quantity,u.code,u.symbol,f.label name,e.label en,s.factor,s.offset,s.mode,s.standard,q.reference_unit=u.id reference
 FROM unit u JOIN quantity q ON q.id=u.quantity_id JOIN unit_scale s ON s.unit_id=u.id
 JOIN quantity_label f ON f.quantity_id=q.id AND f.locale='fr'
 JOIN quantity_label e ON e.quantity_id=q.id AND e.locale='en'
 ORDER BY f.label,reference DESC,u.symbol`,
    )
    .all()
    .map(
      (row) =>
        ({
          ...row,
          reference: !!row.reference,
          standard: !!row.standard,
        }) as Unit,
    );
}
export function addUnit(db: DB, edit: UnitEdit, units: Unit[]) {
  const name = edit.name.trim(),
    symbol = edit.symbol.trim();
  if (
    !symbol ||
    symbol.length > 32 ||
    (!edit.quantity && (!name || units.some((u) => u.name === name)))
  )
    throw Error("Invalid unit");
  if (!edit.quantity) {
    if (edit.factor !== "1" || edit.offset !== "0")
      throw Error("Invalid reference");
    return quantityRow(db, name, edit.en.trim(), symbol, "linear", false);
  }
  const ref = units.find((u) => u.quantity === edit.quantity && u.reference);
  if (
    !ref ||
    ref.mode === "log" ||
    units.some((u) => u.quantity === edit.quantity && u.symbol === symbol)
  )
    throw Error("Unavailable unit");
  const id = randomUUID();
  insert(
    db,
    ref.quantity,
    id,
    symbol,
    edit.factor,
    edit.offset,
    ref.mode,
    false,
  );
  db.prepare(
    "INSERT INTO property_unit SELECT property_id,version,quantity_id,? FROM property_version WHERE quantity_id=? AND storage='technical' AND property_id<>?",
  ).run(id, ref.quantity, fieldIds.impedance);
}
