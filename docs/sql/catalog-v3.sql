-- Run on an empty database, never on a live catalog.
PRAGMA foreign_keys = ON;
PRAGMA recursive_triggers = ON;
BEGIN IMMEDIATE;
CREATE TABLE catalog (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1),
  name TEXT NOT NULL CHECK(trim(name)<>''),
  locale TEXT NOT NULL CHECK(locale IN ('fr','en')),
  theme TEXT NOT NULL CHECK(theme IN ('dark','light','system')),
  reference_locale TEXT NOT NULL DEFAULT 'fr' CHECK(trim(reference_locale)<>''),
  next_ref INTEGER NOT NULL DEFAULT 1 CHECK(next_ref>0),
  code_mask TEXT NOT NULL DEFAULT '{ref}' CHECK(trim(code_mask)<>'')
) STRICT;
CREATE TRIGGER catalog_sequence BEFORE UPDATE OF next_ref ON catalog
WHEN NEW.next_ref < OLD.next_ref BEGIN
  SELECT RAISE(ABORT,'Sequence cannot go backwards');
END;
CREATE TRIGGER catalog_retention BEFORE DELETE ON catalog BEGIN
  SELECT RAISE(ABORT,'Catalog settings required');
END;
CREATE TABLE brand (
  id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(trim(name)<>''),
  short_code TEXT UNIQUE CHECK(trim(short_code)<>'')
) STRICT;
CREATE TRIGGER brand_identity BEFORE UPDATE OF id ON brand WHEN NEW.id<>OLD.id
BEGIN SELECT RAISE(ABORT,'Immutable brand identity'); END;
CREATE TABLE family (
  id TEXT PRIMARY KEY, parent_id TEXT REFERENCES family(id),
  short_code TEXT UNIQUE CHECK(trim(short_code)<>''), position INTEGER NOT NULL DEFAULT 0 CHECK(position>=0),
  CHECK(parent_id IS NOT id)
) STRICT;
CREATE TRIGGER family_identity BEFORE UPDATE OF id ON family WHEN NEW.id<>OLD.id
BEGIN SELECT RAISE(ABORT,'Immutable family identity'); END;
CREATE TRIGGER family_insert_cycle AFTER INSERT ON family
WHEN NEW.parent_id IS NOT NULL BEGIN
  SELECT RAISE(ABORT,'Family cycle') WHERE NEW.id IN (
    WITH RECURSIVE ancestors(id) AS (
      SELECT NEW.parent_id UNION
      SELECT f.parent_id FROM family f JOIN ancestors a ON f.id=a.id
    ) SELECT id FROM ancestors
  );
END;
CREATE INDEX family_children ON family(parent_id,position);
CREATE TRIGGER family_cycle BEFORE UPDATE OF parent_id ON family
WHEN NEW.parent_id IS NOT NULL BEGIN
  SELECT RAISE(ABORT,'Family cycle') WHERE NEW.id IN (
    WITH RECURSIVE ancestors(id) AS (
      SELECT NEW.parent_id UNION
      SELECT f.parent_id FROM family f JOIN ancestors a ON f.id=a.id
    ) SELECT id FROM ancestors
  );
END;
CREATE TABLE family_label (
  family_id TEXT NOT NULL REFERENCES family(id), locale TEXT NOT NULL,
  label TEXT NOT NULL CHECK(trim(label)<>''), PRIMARY KEY(family_id,locale)
) STRICT;

CREATE TABLE article (
  id TEXT PRIMARY KEY, internal_ref INTEGER NOT NULL UNIQUE CHECK(internal_ref>0),
  code_key TEXT NOT NULL UNIQUE, name TEXT NOT NULL CHECK(trim(name)<>''),
  name_revision INTEGER NOT NULL DEFAULT 1 CHECK(name_revision>0),
  model TEXT CHECK(trim(model)<>''), brand_id TEXT REFERENCES brand(id),
  brand_reason TEXT CHECK(trim(brand_reason)<>''), sku_reason TEXT CHECK(trim(sku_reason)<>''),
  family_id TEXT NOT NULL REFERENCES family(id),
  kind TEXT NOT NULL CHECK(kind IN ('equipment','accessory','packaging','kit','intangible')),
  review_status TEXT NOT NULL DEFAULT 'draft' CHECK(review_status IN ('draft','pending_review','validated')),
  manufacturer_status TEXT NOT NULL DEFAULT 'unknown'
    CHECK(manufacturer_status IN ('unknown','announced','in_production','end_of_life','discontinued')),
  archived_at TEXT, last_validated_at TEXT,
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
  CHECK(brand_id IS NULL OR brand_reason IS NULL),
  CHECK(review_status<>'validated' OR (last_validated_at IS NOT NULL AND trim(last_validated_at)<>'')),
  FOREIGN KEY(id,code_key) REFERENCES article_code(article_id,code_key) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY(id,revision,review_status) REFERENCES article_revision(article_id,revision,review_status) DEFERRABLE INITIALLY DEFERRED
) STRICT;
CREATE INDEX article_browse ON article(family_id,archived_at);
CREATE INDEX article_brand ON article(brand_id,model);
CREATE TRIGGER article_identity BEFORE UPDATE OF id,internal_ref ON article
WHEN NEW.id<>OLD.id OR NEW.internal_ref<>OLD.internal_ref BEGIN
  SELECT RAISE(ABORT,'Immutable identity');
END;
CREATE TABLE article_code (
  code_key TEXT PRIMARY KEY CHECK(trim(code_key)<>''),
  article_id TEXT NOT NULL REFERENCES article(id),
  code TEXT NOT NULL CHECK(trim(code)<>''),
  UNIQUE(article_id,code_key), UNIQUE(code)
) STRICT;
CREATE TRIGGER code_owner BEFORE UPDATE ON article_code BEGIN
  SELECT RAISE(ABORT,'Permanent reservation');
END;
CREATE TRIGGER code_retention BEFORE DELETE ON article_code BEGIN
  SELECT RAISE(ABORT,'Permanent reservation');
END;
CREATE TRIGGER revision_start BEFORE INSERT ON article WHEN NEW.revision<>1
BEGIN SELECT RAISE(ABORT,'Start at revision one'); END;
CREATE TRIGGER revision_step BEFORE UPDATE OF revision ON article
WHEN NEW.revision<>OLD.revision AND NEW.revision<>OLD.revision+1
BEGIN SELECT RAISE(ABORT,'Non-sequential revision'); END;
CREATE TABLE article_revision (
  article_id TEXT NOT NULL REFERENCES article(id), revision INTEGER NOT NULL CHECK(revision>0),
  change_id TEXT NOT NULL CHECK(trim(change_id)<>''), changed_at TEXT NOT NULL CHECK(trim(changed_at)<>''),
  actor TEXT NOT NULL CHECK(trim(actor)<>''), origin TEXT NOT NULL CHECK(trim(origin)<>''),
  reason TEXT, significant INTEGER NOT NULL CHECK(significant IN (0,1)),
  review_status TEXT NOT NULL CHECK(review_status IN ('draft','pending_review','validated')),
  changes TEXT NOT NULL CHECK(CASE WHEN json_valid(changes) THEN
    json_type(changes,'$.version') IS 'integer' AND json_extract(changes,'$.version') IS 1
    AND json_type(changes,'$.events') IS 'array' AND json_array_length(changes,'$.events')>0
    ELSE 0 END),
  CHECK(origin<>'restore' OR (reason IS NOT NULL AND trim(reason)<>'')),
  UNIQUE(change_id,article_id),
  PRIMARY KEY(article_id,revision), UNIQUE(article_id,revision,review_status)
) STRICT;
CREATE INDEX revision_time ON article_revision(changed_at,article_id,revision);
CREATE TRIGGER revision_current AFTER INSERT ON article_revision BEGIN
  SELECT RAISE(ABORT,'Unexpected revision') WHERE NOT EXISTS(
    SELECT 1 FROM article WHERE id=NEW.article_id AND revision=NEW.revision AND review_status=NEW.review_status
  ) OR (NEW.revision>1 AND NOT EXISTS(
    SELECT 1 FROM article_revision WHERE article_id=NEW.article_id AND revision=NEW.revision-1
  ));
  SELECT RAISE(ABORT,'Significant change requires review')
    WHERE NEW.significant=1 AND NEW.review_status<>'pending_review' AND EXISTS(
      SELECT 1 FROM article_revision WHERE article_id=NEW.article_id
        AND revision=NEW.revision-1 AND review_status='validated'
    );
  SELECT RAISE(ABORT,'Invalid restoration source') WHERE NEW.origin='restore' AND (
    json_type(NEW.changes,'$.sources') IS NOT 'array' OR json_array_length(NEW.changes,'$.sources')=0
    OR EXISTS(SELECT 1 FROM json_each(NEW.changes,'$.sources') AS src
      WHERE src.type<>'integer' OR src.value>=NEW.revision OR NOT EXISTS(
        SELECT 1 FROM article_revision WHERE article_id=NEW.article_id AND revision=src.value
      ))
    OR (NEW.review_status='validated' AND NOT EXISTS(
      SELECT 1 FROM article_revision WHERE article_id=NEW.article_id
        AND revision=NEW.revision-1 AND review_status='validated'
    ))
  );
END;
CREATE TABLE code_history (
  article_id TEXT NOT NULL, revision INTEGER NOT NULL, code_key TEXT NOT NULL,
  method TEXT NOT NULL CHECK(method IN ('manual','generated','migration')),
  PRIMARY KEY(article_id,revision),
  FOREIGN KEY(article_id,revision) REFERENCES article_revision(article_id,revision),
  FOREIGN KEY(article_id,code_key) REFERENCES article_code(article_id,code_key)
) STRICT;
CREATE TRIGGER article_revision_no_update BEFORE UPDATE ON article_revision
BEGIN SELECT RAISE(ABORT,'Append-only history'); END;
CREATE TRIGGER article_revision_no_delete BEFORE DELETE ON article_revision
BEGIN SELECT RAISE(ABORT,'Append-only history'); END;
CREATE TRIGGER code_history_no_update BEFORE UPDATE ON code_history
BEGIN SELECT RAISE(ABORT,'Append-only history'); END;
CREATE TRIGGER code_history_no_delete BEFORE DELETE ON code_history
BEGIN SELECT RAISE(ABORT,'Append-only history'); END;
CREATE TABLE secondary_family (
  article_id TEXT NOT NULL REFERENCES article(id),family_id TEXT NOT NULL REFERENCES family(id),
  PRIMARY KEY(article_id,family_id)
) STRICT;
CREATE INDEX secondary_browse ON secondary_family(family_id,article_id);
CREATE TRIGGER secondary_insert BEFORE INSERT ON secondary_family
WHEN NEW.family_id=(SELECT family_id FROM article WHERE id=NEW.article_id)
BEGIN SELECT RAISE(ABORT,'Primary family already assigned'); END;
CREATE TRIGGER secondary_update BEFORE UPDATE OF article_id,family_id ON secondary_family
WHEN NEW.family_id=(SELECT family_id FROM article WHERE id=NEW.article_id)
BEGIN SELECT RAISE(ABORT,'Primary family already assigned'); END;
CREATE TRIGGER primary_update BEFORE UPDATE OF family_id ON article
WHEN EXISTS(SELECT 1 FROM secondary_family WHERE article_id=NEW.id AND family_id=NEW.family_id)
BEGIN SELECT RAISE(ABORT,'Remove secondary assignment first'); END;
CREATE TABLE manufacturer_ref (
  id TEXT PRIMARY KEY, article_id TEXT NOT NULL REFERENCES article(id),
  brand_id TEXT REFERENCES brand(id), value TEXT NOT NULL CHECK(trim(value)<>''),
  value_key TEXT NOT NULL CHECK(trim(value_key)<>''), role TEXT NOT NULL CHECK(role IN ('primary','alternate')),
  valid_from TEXT NOT NULL, valid_until TEXT, exception_reason TEXT CHECK(trim(exception_reason)<>''),
  CHECK(valid_until IS NULL OR valid_until>=valid_from)
) STRICT;
CREATE UNIQUE INDEX primary_sku ON manufacturer_ref(article_id) WHERE role='primary' AND valid_until IS NULL;
CREATE UNIQUE INDEX usual_sku ON manufacturer_ref(brand_id,value_key) WHERE valid_until IS NULL AND exception_reason IS NULL;
CREATE UNIQUE INDEX active_article_sku ON manufacturer_ref(article_id,value_key) WHERE valid_until IS NULL;
CREATE TRIGGER sku_brand BEFORE INSERT ON manufacturer_ref
WHEN NEW.valid_until IS NULL AND NEW.brand_id IS NOT
  (SELECT brand_id FROM article WHERE id=NEW.article_id)
BEGIN SELECT RAISE(ABORT,'Active SKU brand mismatch'); END;
CREATE TRIGGER sku_brand_change BEFORE UPDATE OF brand_id ON article
WHEN NEW.brand_id IS NOT OLD.brand_id AND EXISTS(
  SELECT 1 FROM manufacturer_ref WHERE article_id=OLD.id AND valid_until IS NULL)
BEGIN SELECT RAISE(ABORT,'Close active references before changing brand'); END;
CREATE TRIGGER sku_conflict BEFORE INSERT ON manufacturer_ref
WHEN NEW.valid_until IS NULL AND NEW.exception_reason IS NULL AND EXISTS(
  SELECT 1 FROM manufacturer_ref WHERE brand_id=NEW.brand_id AND value_key=NEW.value_key
    AND valid_until IS NULL AND exception_reason IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'SKU exception required'); END;
CREATE TRIGGER sku_history BEFORE UPDATE ON manufacturer_ref
WHEN OLD.valid_until IS NOT NULL OR NEW.valid_until IS NULL OR
  (NEW.id,NEW.article_id,NEW.brand_id,NEW.value,NEW.value_key,NEW.role,NEW.valid_from,NEW.exception_reason)
  IS NOT (OLD.id,OLD.article_id,OLD.brand_id,OLD.value,OLD.value_key,OLD.role,OLD.valid_from,OLD.exception_reason)
BEGIN SELECT RAISE(ABORT,'Only SKU closure allowed'); END;
CREATE TRIGGER sku_keep BEFORE DELETE ON manufacturer_ref
BEGIN SELECT RAISE(ABORT,'Keep SKU history'); END;
CREATE INDEX sku_lookup ON manufacturer_ref(value_key,article_id);
CREATE TABLE external_source (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(trim(kind)<>''), name TEXT NOT NULL CHECK(trim(name)<>'')
) STRICT;
CREATE TABLE external_ref (
  id TEXT PRIMARY KEY, article_id TEXT NOT NULL REFERENCES article(id),
  source_id TEXT NOT NULL REFERENCES external_source(id), value TEXT NOT NULL CHECK(trim(value)<>''),
  url TEXT CHECK(trim(url)<>''), internal_note TEXT, status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','obsolete')),
  UNIQUE(article_id,source_id,value)
) STRICT;
CREATE INDEX external_by_source ON external_ref(source_id,article_id);
CREATE INDEX external_lookup ON external_ref(value);
CREATE TABLE article_symbol (
  id TEXT PRIMARY KEY, article_id TEXT NOT NULL REFERENCES article(id),
  format TEXT NOT NULL CHECK(trim(format)<>''), payload TEXT NOT NULL CHECK(trim(payload)<>''),
  origin TEXT NOT NULL CHECK(origin IN ('existing','generated')), source_label TEXT, payload_source TEXT,
  CHECK((origin='existing' AND payload_source IS NULL) OR
        (origin='generated' AND payload_source IS NOT NULL AND trim(payload_source)<>'')),
  UNIQUE(article_id,format,payload)
) STRICT;
CREATE TRIGGER generated_reference BEFORE INSERT ON article_symbol
WHEN NEW.payload_source='internal_ref' AND NEW.payload IS NOT
  (SELECT printf('%06d',internal_ref) FROM article WHERE id=NEW.article_id)
BEGIN SELECT RAISE(ABORT,'Wrong internal reference'); END;
CREATE TRIGGER symbol_identity BEFORE UPDATE OF article_id,format,payload,origin,payload_source ON article_symbol
WHEN (NEW.article_id,NEW.format,NEW.payload,NEW.origin,NEW.payload_source)
  IS NOT (OLD.article_id,OLD.format,OLD.payload,OLD.origin,OLD.payload_source)
BEGIN SELECT RAISE(ABORT,'Replace symbol explicitly'); END;
CREATE INDEX symbol_lookup ON article_symbol(payload);
CREATE TABLE keyword (
  id TEXT PRIMARY KEY, system_key TEXT UNIQUE CHECK(trim(system_key)<>''),
  visibility TEXT NOT NULL DEFAULT 'internal' CHECK(visibility IN ('internal','public'))
) STRICT;
CREATE TRIGGER keyword_key BEFORE UPDATE OF system_key ON keyword
WHEN NEW.system_key IS NOT OLD.system_key
BEGIN SELECT RAISE(ABORT,'Immutable keyword key'); END;
CREATE TRIGGER keyword_keep BEFORE DELETE ON keyword WHEN OLD.system_key IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Keep system keyword'); END;
CREATE TABLE keyword_label (
  keyword_id TEXT NOT NULL REFERENCES keyword(id), locale TEXT NOT NULL CHECK(trim(locale)<>''),
  label TEXT NOT NULL CHECK(trim(label)<>''), PRIMARY KEY(keyword_id,locale)
) STRICT;
CREATE TABLE article_keyword (
  article_id TEXT NOT NULL REFERENCES article(id), keyword_id TEXT NOT NULL REFERENCES keyword(id),
  PRIMARY KEY(article_id,keyword_id)
) STRICT;
CREATE INDEX keyword_articles ON article_keyword(keyword_id,article_id);

-- Reference content lives on the owner. Translations remember the source revision.
CREATE TABLE name_translation (
  article_id TEXT NOT NULL REFERENCES article(id), locale TEXT NOT NULL,
  name TEXT NOT NULL CHECK(trim(name)<>''), source_revision INTEGER NOT NULL CHECK(source_revision>0),
  confirmed INTEGER NOT NULL CHECK(confirmed IN (0,1)), PRIMARY KEY(article_id,locale)
) STRICT;
-- Source changes and translation confirmations use independent revisions.
CREATE TABLE description (
  article_id TEXT NOT NULL REFERENCES article(id), kind TEXT NOT NULL CHECK(kind IN ('short','detailed')),
  body TEXT NOT NULL CHECK(trim(body)<>''), revision INTEGER NOT NULL CHECK(revision>0),
  CHECK(kind='short' OR CASE WHEN json_valid(body) THEN
    json_type(body,'$.version') IS 'integer' AND json_extract(body,'$.version') IS 1 AND
    json_extract(body,'$.kind') IS 'description' AND json_type(body,'$.blocks') IS 'array'
    ELSE 0 END), PRIMARY KEY(article_id,kind)
) STRICT;
CREATE TABLE description_translation (
  article_id TEXT NOT NULL, kind TEXT NOT NULL, locale TEXT NOT NULL,
  body TEXT NOT NULL CHECK(trim(body)<>''), source_revision INTEGER NOT NULL CHECK(source_revision>0),
  confirmed INTEGER NOT NULL CHECK(confirmed IN (0,1)),
  CHECK(kind='short' OR CASE WHEN json_valid(body) THEN
    json_type(body,'$.version') IS 'integer' AND json_extract(body,'$.version') IS 1 AND
    json_extract(body,'$.kind') IS 'description' AND json_type(body,'$.blocks') IS 'array'
    ELSE 0 END), PRIMARY KEY(article_id,kind,locale),
  FOREIGN KEY(article_id,kind) REFERENCES description(article_id,kind)
) STRICT;
CREATE TABLE internal_note (
  article_id TEXT PRIMARY KEY REFERENCES article(id), document TEXT NOT NULL CHECK(CASE WHEN json_valid(document) THEN
    json_type(document,'$.version') IS 'integer' AND json_extract(document,'$.version') IS 1 AND
    json_extract(document,'$.kind') IS 'internalNote' AND json_type(document,'$.blocks') IS 'array'
    ELSE 0 END)
) STRICT;
CREATE TABLE usage_entry (
  id TEXT PRIMARY KEY, owner_article_id TEXT REFERENCES article(id),
  label TEXT NOT NULL CHECK(trim(label)<>''), revision INTEGER NOT NULL CHECK(revision>0)
) STRICT;
CREATE TABLE usage_translation (
  usage_id TEXT NOT NULL REFERENCES usage_entry(id), locale TEXT NOT NULL,
  label TEXT NOT NULL CHECK(trim(label)<>''), source_revision INTEGER NOT NULL CHECK(source_revision>0),
  confirmed INTEGER NOT NULL CHECK(confirmed IN (0,1)), PRIMARY KEY(usage_id,locale)
) STRICT;
CREATE TABLE article_usage (
  article_id TEXT NOT NULL REFERENCES article(id), usage_id TEXT NOT NULL REFERENCES usage_entry(id),
  position INTEGER NOT NULL CHECK(position>=0), PRIMARY KEY(article_id,usage_id), UNIQUE(article_id,position)
) STRICT;
CREATE INDEX usage_articles ON article_usage(usage_id,article_id);
CREATE TRIGGER usage_owner BEFORE INSERT ON article_usage
WHEN EXISTS(SELECT 1 FROM usage_entry WHERE id=NEW.usage_id AND owner_article_id<>NEW.article_id)
BEGIN SELECT RAISE(ABORT,'Private usage'); END;
CREATE TRIGGER usage_link BEFORE UPDATE OF article_id,usage_id ON article_usage
BEGIN SELECT RAISE(ABORT,'Recreate usage link'); END;
CREATE TRIGGER usage_scope BEFORE UPDATE OF owner_article_id ON usage_entry
WHEN OLD.owner_article_id IS NOT NEW.owner_article_id
BEGIN SELECT RAISE(ABORT,'Immutable usage scope'); END;

CREATE TRIGGER description_revision BEFORE UPDATE OF body,revision ON description
WHEN NEW.revision<>OLD.revision+(NEW.body<>OLD.body)
BEGIN SELECT RAISE(ABORT,'Invalid source revision'); END;
CREATE TRIGGER description_translation_insert BEFORE INSERT ON description_translation
WHEN trim(NEW.locale)='' OR lower(trim(NEW.locale))=lower((SELECT reference_locale FROM catalog))
  OR NEW.source_revision IS NOT (SELECT revision FROM description WHERE article_id=NEW.article_id AND kind=NEW.kind)
BEGIN SELECT RAISE(ABORT,'Invalid translation target or stale source'); END;
CREATE TRIGGER description_translation_update BEFORE UPDATE ON description_translation
WHEN trim(NEW.locale)='' OR lower(trim(NEW.locale))=lower((SELECT reference_locale FROM catalog))
  OR NEW.source_revision IS NOT (SELECT revision FROM description WHERE article_id=NEW.article_id AND kind=NEW.kind)
BEGIN SELECT RAISE(ABORT,'Invalid translation target or stale source'); END;
CREATE VIEW description_translation_state AS
SELECT t.*, CASE WHEN t.source_revision<>s.revision THEN 'needs_update'
  WHEN t.confirmed=1 THEN 'current' ELSE 'in_progress' END AS translation_state
FROM description_translation t JOIN description s ON s.article_id=t.article_id AND s.kind=t.kind;
CREATE TRIGGER usage_entry_revision BEFORE UPDATE OF label,revision ON usage_entry
WHEN NEW.revision<>OLD.revision+(NEW.label<>OLD.label)
BEGIN SELECT RAISE(ABORT,'Invalid source revision'); END;
CREATE TRIGGER usage_translation_insert BEFORE INSERT ON usage_translation
WHEN trim(NEW.locale)='' OR lower(trim(NEW.locale))=lower((SELECT reference_locale FROM catalog))
  OR NEW.source_revision IS NOT (SELECT revision FROM usage_entry WHERE id=NEW.usage_id)
BEGIN SELECT RAISE(ABORT,'Invalid translation target or stale source'); END;
CREATE TRIGGER usage_translation_update BEFORE UPDATE ON usage_translation
WHEN trim(NEW.locale)='' OR lower(trim(NEW.locale))=lower((SELECT reference_locale FROM catalog))
  OR NEW.source_revision IS NOT (SELECT revision FROM usage_entry WHERE id=NEW.usage_id)
BEGIN SELECT RAISE(ABORT,'Invalid translation target or stale source'); END;
CREATE VIEW usage_translation_state AS
SELECT t.*, CASE WHEN t.source_revision<>s.revision THEN 'needs_update'
  WHEN t.confirmed=1 THEN 'current' ELSE 'in_progress' END AS translation_state
FROM usage_translation t JOIN usage_entry s ON s.id=t.usage_id;

CREATE TABLE article_measure (
  article_id TEXT PRIMARY KEY REFERENCES article(id),
  impedance_ohm REAL CHECK(impedance_ohm>=0 AND impedance_ohm<=1.7976931348623157e308), net_kg REAL CHECK(net_kg>=0 AND net_kg<=1.7976931348623157e308),
  width_mm REAL CHECK(width_mm>0 AND width_mm<=1.7976931348623157e308), height_mm REAL CHECK(height_mm>0 AND height_mm<=1.7976931348623157e308), depth_mm REAL CHECK(depth_mm>0 AND depth_mm<=1.7976931348623157e308),
  distributed_reason TEXT CHECK(trim(distributed_reason)<>'')
) STRICT;
CREATE VIEW transport_measure AS
SELECT m.article_id, m.net_kg, m.width_mm, m.height_mm, m.depth_mm,
       (m.width_mm/1000.0)*(m.height_mm/1000.0)*(m.depth_mm/1000.0) AS volume_m3
FROM article_measure m JOIN article a ON a.id=m.article_id
WHERE a.kind<>'intangible' AND NOT (a.kind='kit' AND m.distributed_reason IS NOT NULL);
CREATE TABLE search_term (
  article_id TEXT NOT NULL REFERENCES article(id), field TEXT NOT NULL,
  term TEXT NOT NULL CHECK(length(term)>0), PRIMARY KEY(article_id,field,term)
) STRICT;
CREATE INDEX term_lookup ON search_term(term,article_id);
CREATE VIEW article_directory AS
  SELECT a.*, c.code FROM article a JOIN article_code c ON c.article_id=a.id AND c.code_key=a.code_key;
PRAGMA user_version=3;
COMMIT;
