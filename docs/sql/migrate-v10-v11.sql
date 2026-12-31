CREATE TABLE catalog_relation(
 id TEXT PRIMARY KEY CHECK(length(id)=36),
 from_article TEXT NOT NULL REFERENCES article(id),
 to_article TEXT NOT NULL REFERENCES article(id),
 kind TEXT NOT NULL CHECK(kind IN ('HAS_ACCESSORY','PACKAGED_IN')),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
 qty INTEGER NOT NULL DEFAULT 1 CHECK(qty>0),
 option INTEGER NOT NULL DEFAULT 0 CHECK(option BETWEEN 0 AND 2),
 capacity INTEGER,
 condition TEXT NOT NULL DEFAULT '',
 note TEXT NOT NULL DEFAULT '',
 proof TEXT NOT NULL DEFAULT '',
 publish_from INTEGER NOT NULL DEFAULT 0 CHECK(publish_from IN (0,1)),
 publish_to INTEGER NOT NULL DEFAULT 0 CHECK(publish_to IN (0,1)),
 preferred INTEGER NOT NULL DEFAULT 0 CHECK(preferred IN (0,1)),
 removed_at TEXT,
 removal_reason TEXT NOT NULL DEFAULT '',
 CHECK(from_article<>to_article),
 CHECK(preferred=0 OR kind='PACKAGED_IN'),
 CHECK(preferred=0 OR removed_at IS NULL),
 CHECK(removed_at IS NULL OR trim(removal_reason)<>''),
 CHECK((kind='PACKAGED_IN' AND capacity IS NOT NULL AND capacity>0) OR
       (kind='HAS_ACCESSORY' AND capacity IS NULL))
) STRICT;
CREATE INDEX catalog_relation_from ON catalog_relation(from_article,kind,removed_at);
CREATE INDEX catalog_relation_to ON catalog_relation(to_article,kind,removed_at);
CREATE UNIQUE INDEX catalog_relation_active_pair ON catalog_relation(kind,from_article,to_article)
 WHERE removed_at IS NULL;
CREATE UNIQUE INDEX catalog_relation_preferred_package ON catalog_relation(from_article)
 WHERE kind='PACKAGED_IN' AND preferred=1 AND removed_at IS NULL;
CREATE TRIGGER catalog_relation_validate_insert BEFORE INSERT ON catalog_relation
BEGIN
 SELECT CASE
  WHEN (SELECT kind FROM article WHERE id=NEW.from_article)<>'equipment'
   THEN RAISE(ABORT,'Source must be equipment')
  WHEN NEW.kind='HAS_ACCESSORY' AND (SELECT kind FROM article WHERE id=NEW.to_article)<>'accessory'
   THEN RAISE(ABORT,'Target must be an accessory')
  WHEN NEW.kind='PACKAGED_IN' AND (SELECT kind FROM article WHERE id=NEW.to_article)<>'packaging'
   THEN RAISE(ABORT,'Target must be packaging')
 END;
END;
CREATE TRIGGER catalog_relation_validate_update BEFORE UPDATE OF from_article,to_article,kind ON catalog_relation
BEGIN
 SELECT CASE
  WHEN (SELECT kind FROM article WHERE id=NEW.from_article)<>'equipment'
   THEN RAISE(ABORT,'Source must be equipment')
  WHEN NEW.kind='HAS_ACCESSORY' AND (SELECT kind FROM article WHERE id=NEW.to_article)<>'accessory'
   THEN RAISE(ABORT,'Target must be an accessory')
  WHEN NEW.kind='PACKAGED_IN' AND (SELECT kind FROM article WHERE id=NEW.to_article)<>'packaging'
   THEN RAISE(ABORT,'Target must be packaging')
 END;
END;
CREATE TRIGGER catalog_relation_identity_update BEFORE UPDATE OF id,from_article,to_article,kind ON catalog_relation
WHEN NEW.id<>OLD.id OR NEW.from_article<>OLD.from_article OR
     NEW.to_article<>OLD.to_article OR NEW.kind<>OLD.kind
BEGIN SELECT RAISE(ABORT,'Relationship identity is immutable'); END;
CREATE TRIGGER catalog_relation_revision_step BEFORE UPDATE OF revision ON catalog_relation
WHEN NEW.revision<>OLD.revision+1
BEGIN SELECT RAISE(ABORT,'Invalid relationship revision'); END;
CREATE TRIGGER catalog_relation_no_delete BEFORE DELETE ON catalog_relation
BEGIN SELECT RAISE(ABORT,'Relationship identity is permanent'); END;
CREATE TRIGGER catalog_relation_validate_article_kind BEFORE UPDATE OF kind ON article
WHEN EXISTS(SELECT 1 FROM catalog_relation r WHERE r.removed_at IS NULL AND
  ((r.from_article=OLD.id AND NEW.kind<>'equipment') OR
   (r.to_article=OLD.id AND
    ((r.kind='HAS_ACCESSORY' AND NEW.kind<>'accessory') OR
     (r.kind='PACKAGED_IN' AND NEW.kind<>'packaging')))))
BEGIN SELECT RAISE(ABORT,'Article kind conflicts with an active relationship'); END;
CREATE TABLE catalog_relation_event(
 id TEXT PRIMARY KEY CHECK(length(id)=36),
 relation_id TEXT NOT NULL REFERENCES catalog_relation(id),
 revision INTEGER NOT NULL CHECK(revision>0),
 occurred_at TEXT NOT NULL,
 reason TEXT NOT NULL DEFAULT '',
 snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),
 UNIQUE(relation_id,revision)
) STRICT;
CREATE TRIGGER catalog_relation_event_current BEFORE INSERT ON catalog_relation_event
WHEN NOT EXISTS(SELECT 1 FROM catalog_relation r WHERE r.id=NEW.relation_id AND r.revision=NEW.revision)
BEGIN SELECT RAISE(ABORT,'Relationship event revision mismatch'); END;
CREATE TRIGGER catalog_relation_event_no_update BEFORE UPDATE ON catalog_relation_event
BEGIN SELECT RAISE(ABORT,'Relationship history is immutable'); END;
CREATE TRIGGER catalog_relation_event_no_delete BEFORE DELETE ON catalog_relation_event
BEGIN SELECT RAISE(ABORT,'Relationship history is permanent'); END;
PRAGMA user_version=11;
