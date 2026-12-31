import type { Answer, Meta } from "./answers";
import type { Details } from "./service";
import type { Directory } from "./directory";
import { uuid } from "./presentation";
export type Evidence = NonNullable<Meta["proofs"]>[number];
export function stale(meta: Meta | undefined, proofs: Evidence[]) {
  return !!meta?.proofs?.some((p) =>
    proofs.some((v) => v.id === p.id && v.version > p.version),
  );
}
export function lockChange(
  before: Meta | undefined,
  after: Meta | undefined,
  changed: boolean,
  removed = false,
) {
  if (!before?.locked) return;
  if (
    removed ||
    (!after?.locked && !after?.reason?.trim()) ||
    (after?.locked && changed)
  )
    throw Error("Locked technical value");
}
export function guardValues(
  dir: Directory,
  old: Details,
  rows: Answer[],
  impedance: number | null,
  control?: Meta,
) {
  const check = (meta?: Meta) => {
    if (!meta) return;
    if (meta.source && !dir.source.some((s) => s.id === meta.source))
      throw Error("Unknown source");
    if (
      meta.verification &&
      !["pending", "review", "verified"].includes(meta.verification)
    )
      throw Error("Invalid verification");
    if (
      meta.confidence !== undefined &&
      (!Number.isInteger(meta.confidence) ||
        meta.confidence < 0 ||
        meta.confidence > 3)
    )
      throw Error("Invalid confidence");
    if (meta.locked !== undefined && typeof meta.locked !== "boolean")
      throw Error("Invalid lock");
    for (const p of meta.proofs ?? [])
      if (
        !uuid.test(p.id) ||
        !Number.isSafeInteger(p.version) ||
        p.version < 1 ||
        !p.reference.trim()
      )
        throw Error("Invalid evidence");
  };
  const different = (a: unknown, b: unknown) =>
    JSON.stringify(a) !== JSON.stringify(b);
  check(control);
  lockChange(
    old.impedanceMeta,
    control,
    old.impedance !== impedance || different(old.impedanceMeta, control),
  );
  for (const row of rows) {
    check(row.meta);
    for (const cell of row.cells) check(cell.meta);
  }
  for (const a of old.answers ?? []) {
    const b = rows.find((r) => r.id === a.id);
    lockChange(a.meta, b?.meta, different(a, b), !b);
    if (
      a.cells.some((c) => c.meta?.locked) &&
      different(a.meta?.baseline, b?.meta?.baseline)
    )
      throw Error("Locked override");
    for (const c of a.cells) {
      const next = b?.cells.find((n) => n.id === c.id);
      lockChange(c.meta, next?.meta, different(c, next), !next);
    }
  }
}
