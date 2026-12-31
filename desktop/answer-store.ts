import { randomUUID } from "node:crypto";
import type { DatabaseSync as DB } from "node:sqlite";
import type { Answer } from "./answers";

export function readAnswers(db: DB, article: string): Answer[] {
  const rows = new Map<string, Answer>();
  for (const r of db
    .prepare(
      `SELECT o.id,o.property_id,r.metadata,c.id cell,c.role_id,c.property_id child,c.payload
  FROM property_occurrence o JOIN answer_row r ON r.occurrence_id=o.id
  JOIN answer_cell c ON c.occurrence_id=o.id WHERE o.article_id=? ORDER BY o.property_id,o.position,c.rowid`,
    )
    .all(article)) {
    const id = String(r.id);
    if (!rows.has(id))
      rows.set(id, {
        id,
        property: String(r.property_id),
        cells: [],
        ...JSON.parse(String(r.metadata)),
      });
    rows
      .get(id)!
      .cells.push({
        id: String(r.cell),
        role: String(r.role_id),
        property: String(r.child),
        ...JSON.parse(String(r.payload)),
      });
  }
  return [...rows.values()];
}
export function writeAnswers(db: DB, article: string, rows: Answer[]) {
  const prior = readAnswers(db, article);
  const claim = db.prepare(
    "INSERT OR IGNORE INTO technical_identity VALUES(?,?,?,?,?)",
  );
  const verify = db.prepare(
    "SELECT 1 FROM technical_identity WHERE id=? AND article_id=? AND property_id=? AND parent=? AND role=?",
  );
  function own(id: string, property: string, parent = "", role = "") {
    claim.run(id, article, property, parent, role);
    if (!verify.get(id, article, property, parent, role))
      throw Error("Technical identity already reserved");
  }
  const positions = new Map<string, number>();
  const remove = db.prepare(
    "DELETE FROM property_occurrence WHERE id=? AND article_id=?",
  );
  for (const r of prior) remove.run(r.id, article);
  const add =
    db.prepare(`INSERT INTO property_occurrence(id,article_id,property_id,version,kind,multiple,position)
 SELECT ?,?,property_id,version,kind,multiple,? FROM property_version WHERE property_id=? ORDER BY version DESC LIMIT 1`);
  for (const r of rows) {
    own(r.id, r.property);
    const index = positions.get(r.property) ?? 0;
    positions.set(r.property, index + 1);
    add.run(r.id, article, index, r.property);
    db.prepare("INSERT INTO answer_row VALUES(?,?)").run(
      r.id,
      JSON.stringify({ meta: r.meta }),
    );
    for (const { id, property, role, ...payload } of r.cells) {
      own(id, property, r.id, role);
      db.prepare("INSERT INTO answer_cell VALUES(?,?,?,?,?)").run(
        id,
        r.id,
        role,
        property,
        JSON.stringify(payload),
      );
    }
  }
}
export function seedAnswers(db: DB, article: string) {
  const property = randomUUID(),
    rule = randomUUID();
  const unit = db
    .prepare("SELECT id,quantity_id FROM unit WHERE symbol='dB SPL'")
    .get()!;
  db.prepare(
    "INSERT INTO technical_property VALUES(?,'decimal','technical',NULL)",
  ).run(property);
  db.prepare(
    "INSERT INTO property_label(property_id,locale,label) VALUES(?,'fr','SPL maximal'),(?,'en','Maximum SPL')",
  ).run(property, property);
  db.prepare("INSERT INTO property_details VALUES(?,'max_spl',NULL)").run(
    property,
  );
  db.prepare(
    "INSERT INTO property_version(property_id,version,kind,storage,quantity_id,numeric_form) VALUES(?,1,'decimal','technical',?,'single')",
  ).run(property, unit.quantity_id);
  db.prepare("INSERT INTO property_unit VALUES(?,1,?,?)").run(
    property,
    unit.quantity_id,
    unit.id,
  );
  db.prepare(
    "INSERT INTO numeric_policy VALUES(?,1,'single',0,NULL,NULL,2)",
  ).run(property);
  db.prepare("INSERT INTO property_rule VALUES(?,?,NULL,?,'add')").run(
    rule,
    property,
    article,
  );
  db.prepare(
    "INSERT INTO rule_setting(rule_id,property_id,version,setting,kpi) VALUES(?,?,1,'kpi',1)",
  ).run(rule, property);
  writeAnswers(db, article, [
    {
      id: randomUUID(),
      property,
      cells: [
        {
          id: randomUUID(),
          role: "",
          property,
          text: "129",
          unit: String(unit.id),
        },
      ],
    },
  ]);
}
export function storeEvidence(
  db: DB,
  metadata: (import("./answers").Meta | undefined)[],
) {
  for (const meta of metadata)
    for (const p of meta?.proofs ?? []) {
      const old = db
        .prepare(
          "SELECT reference FROM evidence_version WHERE id=? AND version=?",
        )
        .get(p.id, p.version);
      if (old && old.reference !== p.reference)
        throw Error("Evidence version conflict");
      if (
        !old &&
        p.version > 1 &&
        !db
          .prepare("SELECT 1 FROM evidence_version WHERE id=? AND version=?")
          .get(p.id, p.version - 1)
      )
        throw Error("Missing evidence version");
      if (!old)
        db.prepare("INSERT INTO evidence_version VALUES(?,?,?)").run(
          p.id,
          p.version,
          p.reference,
        );
    }
}
