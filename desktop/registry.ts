import { createHash, randomUUID } from "node:crypto";
import type { DatabaseSync as DB } from "node:sqlite";
import { articles, record } from "./identification";
import {
  affected,
  blank,
  branch,
  generate,
  sections,
  type Directory,
  type Edit,
  type Entry,
} from "./directory";
export function directory(db: DB): Directory {
  const read = (sql: string) =>
    db
      .prepare(sql)
      .all()
      .map((row) => ({ ...blank(), ...row }) as Entry);
  return {
    family: read(
      `SELECT f.id,x.label name,coalesce(y.label,'') en,coalesce(f.parent_id,'') parent,coalesce(f.short_code,'') short,f.position FROM family f JOIN family_label x ON x.family_id=f.id AND x.locale='fr' LEFT JOIN family_label y ON y.family_id=f.id AND y.locale='en' ORDER BY f.position,x.label,f.id`,
    ),
    brand: read(
      "SELECT id,name,coalesce(short_code,'') short FROM brand ORDER BY name,id",
    ),
    keyword: read(
      `SELECT k.id,x.label name,coalesce(y.label,'') en,coalesce(k.system_key,'') system,k.visibility FROM keyword k JOIN keyword_label x ON x.keyword_id=k.id AND x.locale='fr' LEFT JOIN keyword_label y ON y.keyword_id=k.id AND y.locale='en' ORDER BY x.label,k.id`,
    ),
    source: read("SELECT id,name,kind FROM external_source ORDER BY name,id"),
    mask: read("SELECT 'mask' id,code_mask name FROM catalog"),
  };
}
export function token(db: DB, dir: Directory) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        dir,
        db.prepare("SELECT id,revision FROM article ORDER BY id").all(),
      ]),
    )
    .digest("hex");
}
export function editDirectory(db: DB, edit: Edit) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const dir = directory(db),
      section = edit.section;
    if (!sections.includes(section) || token(db, dir) !== edit.token)
      throw Error("Stale directory");
    const e = { ...edit.entry };
    const old = dir[section].find((r) => r.id === e.id);
    if ((e.id && !old) || (edit.remove && !old)) throw Error("Unknown entry");
    const id = e.id || randomUUID();
    const run = (sql: string, ...args: (string | number | null)[]) =>
      db.prepare(sql).run(...args);
    const before =
      old && section !== "mask"
        ? affected(section, old, { directory: dir, articles: articles(db) })
        : [];
    const name = e.name.trim().normalize("NFC"),
      short = e.short.trim().normalize("NFC") || null,
      en = e.en.trim().normalize("NFC");
    if (!name) throw Error("Missing name");
    if (edit.remove) {
      if (section === "mask" || old?.system || before.length)
        throw Error("Protected entry");
      if (section === "family")
        run("DELETE FROM family_label WHERE family_id=?", id);
      if (section === "keyword")
        run("DELETE FROM keyword_label WHERE keyword_id=?", id);
      const table = section === "source" ? "external_source" : section;
      run("DELETE FROM " + table + " WHERE id=?", id);
    } else {
      const duplicate = dir[section].some(
        (r) =>
          r.id !== id &&
          r.name === name &&
          (section !== "family" || r.parent === e.parent),
      );
      if (duplicate && section !== "brand") throw Error("Duplicate name");
      if (section === "mask") {
        generate(name, { brand: "B", family: "F", model: "M", ref: "000001" });
        run("UPDATE catalog SET code_mask=?", name);
      } else if (section === "brand") {
        if (duplicate && !short) throw Error("Ambiguous brand");
        run(
          "INSERT INTO brand VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,short_code=excluded.short_code",
          id,
          name,
          short,
        );
      } else if (section === "source") {
        run(
          "INSERT INTO external_source VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,name=excluded.name",
          id,
          e.kind.trim(),
          name,
        );
      } else {
        if (section === "family") {
          if (
            !Number.isSafeInteger(e.position) ||
            e.position < 0 ||
            branch(dir.family, id).has(e.parent)
          )
            throw Error("Invalid hierarchy");
          run(
            "INSERT INTO family(id,parent_id,short_code,position) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET parent_id=excluded.parent_id,short_code=excluded.short_code,position=excluded.position",
            id,
            e.parent || null,
            short,
            e.position,
          );
        } else {
          if (en && dir.keyword.some((k) => k.id !== id && k.en === en))
            throw Error("Duplicate translation");
          run(
            "INSERT INTO keyword VALUES(?,NULL,?) ON CONFLICT(id) DO UPDATE SET visibility=excluded.visibility",
            id,
            e.visibility,
          );
        }
        const table = section + "_label";
        run(
          "DELETE FROM " +
            table +
            " WHERE " +
            section +
            "_id=? AND locale IN ('fr','en')",
          id,
        );
        run("INSERT INTO " + table + " VALUES(?,'fr',?)", id, name);
        if (en) run("INSERT INTO " + table + " VALUES(?,'en',?)", id, en);
      }
    }
    const after = directory(db)[section].find((r) => r.id === id);
    const batch = randomUUID();

    if (old && after && JSON.stringify(old) !== JSON.stringify(after)) {
      const significant =
        section === "brand"
          ? old.name !== name
          : section === "keyword"
            ? old.visibility === "public" || after.visibility === "public"
            : section === "family" &&
              (old.parent !== after.parent ||
                old.name !== name ||
                old.en !== en);
      for (const a of before) {
        const review =
          significant &&
          (section !== "family" || branch(dir.family, id).has(a.family_id));
        const updated = run(
          "UPDATE article SET revision=revision+1,review_status=CASE WHEN ? AND review_status='validated' THEN 'pending_review' ELSE review_status END WHERE id=? AND revision=?",
          Number(review),
          a.id,
          a.revision!,
        );
        if (updated.changes !== 1) throw Error("Stale shared draft");
        record(
          db,
          articles(db, a.id)[0],
          batch,
          "shared",
          a as ReturnType<typeof articles>[number],
          { section, old, after },
          false,
          { significant: review },
        );
      }
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
