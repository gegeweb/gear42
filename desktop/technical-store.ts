import { referenceNumber, type OriginalInput } from "./measures";
import { readUnits } from "./unit-store";
import { randomUUID } from "node:crypto";
import type { DatabaseSync as DB } from "node:sqlite";
import { fieldIds } from "./presentation";

export function impedanceIdentity(db: DB, article: string) {
  const row = db
    .prepare(
      "SELECT occurrence_id,cell_id FROM article_impedance WHERE article_id=?",
    )
    .get(article);
  return (
    row && {
      propertyId: fieldIds.impedance,
      occurrenceId: row.occurrence_id,
      cellId: row.cell_id,
      version: 1,
      unit: "ohm",
    }
  );
}

// The caller owns the article transaction and its revision.
export function writeImpedance(
  db: DB,
  article: string,
  value: number | null,
  input?: OriginalInput,
  refreshInput = false,
) {
  const current = impedanceIdentity(db, article);
  if (value === null) {
    if (current) {
      db.prepare("DELETE FROM numeric_value WHERE cell_id=?").run(
        current.cellId,
      );
      db.prepare("DELETE FROM property_cell WHERE id=?").run(current.cellId);
      db.prepare("DELETE FROM property_occurrence WHERE id=?").run(
        current.occurrenceId,
      );
    }
    return current;
  }
  if (!Number.isFinite(value) || value < 0) throw Error("Invalid impedance");
  const saveInput = (cell: string) => {
    db.prepare("DELETE FROM measurement_input WHERE cell_id=?").run(cell);
    if (!input) return;
    const units = readUnits(db);
    const unit = units.find((u) => u.id === input.unitId);
    if (
      !unit ||
      unit.quantity !==
        units.find((u) => u.code === "ohm" && u.standard)?.quantity ||
      referenceNumber(input.text, unit) !== value
    )
      throw Error("Invalid impedance input");
    db.prepare("INSERT INTO measurement_input VALUES(?,?,?)").run(
      cell,
      input.unitId,
      input.text,
    );
  };
  if (current) {
    const changed = db
      .prepare(
        "UPDATE numeric_value SET original=?,input_text=NULL WHERE cell_id=? AND original<>?",
      )
      .run(value, current.cellId, value);
    if (changed.changes || refreshInput) saveInput(String(current.cellId));
    return current;
  }
  const occurrence = randomUUID(),
    cell = randomUUID();
  db.prepare(
    "INSERT INTO property_occurrence(id,article_id,property_id,kind,position) VALUES(?,?,?,'decimal',0)",
  ).run(occurrence, article, fieldIds.impedance);
  db.prepare("INSERT INTO property_cell VALUES(?,?,?,1,'decimal')").run(
    cell,
    occurrence,
    fieldIds.impedance,
  );
  const added = db
    .prepare(
      `INSERT INTO numeric_value(cell_id,property_id,version,kind,original,unit_id,conversion_version)
    SELECT ?,property_id,version,'decimal',?,unit_id,1 FROM property_unit WHERE property_id=? AND version=1 AND unit_id=(SELECT reference_unit FROM quantity WHERE id=property_unit.quantity_id)`,
    )
    .run(cell, value, fieldIds.impedance);
  if (added.changes !== 1) throw Error("Missing impedance unit");
  saveInput(cell);
  return impedanceIdentity(db, article);
}
