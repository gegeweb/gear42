import type { DatabaseSync as DB } from "node:sqlite";
import { randomUUID } from "node:crypto";
import {
  combine,
  selectedAnswers,
  checkRestoreLocks,
  differences,
  equal,
  fields,
  restorable,
  value,
  type Restore,
  type Revision,
  type Saved,
} from "./history";
import type { Details } from "./service";

export function history(db: DB, id: string): Revision[] {
  return db
    .prepare(
      "SELECT * FROM article_revision WHERE article_id=? ORDER BY revision DESC",
    )
    .all(id)
    .map((row) => {
      const changes = JSON.parse(String(row.changes)),
        event = changes.events[0];
      const after = event.after as Saved;
      if (
        changes.version !== 1 ||
        after?.id !== id ||
        after.revision !== row.revision
      )
        throw Error("Unsupported revision");
      const keys = event.before
        ? differences(event.before, after)
        : fields.filter((k) => value(after, k) !== undefined);
      if (event.shared) keys.push("shared");
      return {
        revision: after.revision,
        traces: changes.traces,
        enrichment: changes.enrichment,
        date: String(row.changed_at),
        actor: String(row.actor),
        origin: String(row.origin),
        batch: String(row.change_id),
        significant: !!row.significant,
        reason: String(row.reason ?? ""),
        sources: changes.sources ?? [],
        fields: keys,
        after,
        shared: event.shared,
      };
    });
}
export function restoreDraft(
  db: DB,
  current: Saved,
  request: Restore,
): Details {
  const { source, reason, fields: keys } = request;
  if (
    !reason.trim() ||
    request.revision !== current.revision ||
    !Number.isSafeInteger(source) ||
    source >= current.revision ||
    !Array.isArray(keys) ||
    !keys.length ||
    keys.some((k) => !fields.includes(k) || !restorable(k))
  )
    throw Error("Invalid restoration");
  const prior = history(db, current.id).find(
    (r) => r.revision === source,
  )?.after;
  if (!prior || keys.some((k) => value(prior, k) === undefined))
    throw Error("Unknown historical value");
  const next = combine(current, prior, keys);
  if (request.targets?.length) {
    if (!Array.isArray(request.targets) || !keys.includes("answers"))
      throw Error("Invalid selection");
    next.answers = selectedAnswers(current, prior, request.targets);
  }
  checkRestoreLocks(current, next, keys);
  const p = next.presentation;
  const content = keys.some((k) =>
    ["short", "detail", "uses", "note"].includes(k),
  );
  if (
    content &&
    (prior.presentation.unsupported || current.presentation.unsupported)
  )
    throw Error("Unsupported document");
  for (const k of ["short", "detail"] as const) {
    if (!keys.includes(k)) continue;
    const old = current.presentation[k],
      target = p[k];
    if (equal(old.fr, target.fr) && equal(old.en, target.en)) {
      Object.assign(target, old);
      continue;
    }
    Object.assign(target, {
      revision: old.revision,
      sourceRevision: old.sourceRevision,
      confirmed: false,
      bind: !!target.en,
    });
  }
  if (keys.includes("uses")) {
    p.uses = p.uses.map((u) => {
      const existing = current.presentation.uses.find((v) => v.id === u.id);
      if (existing && equal(existing.label, u.label)) return existing;
      // A historical shared label must never overwrite the live directory.
      return {
        id: randomUUID(),
        shared: false,
        label: {
          ...u.label,
          revision: 0,
          sourceRevision: 0,
          confirmed: false,
          bind: !!u.label.en,
        },
      };
    });
  }
  return {
    ...next,
    description: current.description,
    restore: request,
    presentationEdit: content
      ? { value: p, removeTranslated: true }
      : undefined,
  };
}
