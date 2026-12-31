-- Apply inside the adapter transaction, including during initial creation.
CREATE TABLE quantity (
  id TEXT PRIMARY KEY, reference_unit TEXT NOT NULL,
  FOREIGN KEY(id,reference_unit) REFERENCES unit(quantity_id,id) DEFERRABLE INITIALLY DEFERRED
) STRICT;
CREATE TABLE unit (
  id TEXT PRIMARY KEY, quantity_id TEXT NOT NULL REFERENCES quantity(id),
  code TEXT NOT NULL CHECK(trim(code)<>''), symbol TEXT NOT NULL,
  UNIQUE(quantity_id,id), UNIQUE(quantity_id,code)
) STRICT;
CREATE TABLE unit_conversion (
  unit_id TEXT NOT NULL REFERENCES unit(id), version INTEGER NOT NULL CHECK(version>0),
  factor REAL NOT NULL CHECK(factor>0 AND factor<=1.7976931348623157e308),
  offset REAL NOT NULL CHECK(abs(offset)<=1.7976931348623157e308),
  PRIMARY KEY(unit_id,version)
) STRICT;
CREATE TRIGGER conversion_update BEFORE UPDATE ON unit_conversion BEGIN
  SELECT RAISE(ABORT,'Immutable conversion');
END;
CREATE TRIGGER conversion_delete BEFORE DELETE ON unit_conversion BEGIN
  SELECT RAISE(ABORT,'Immutable conversion');
END;
CREATE TABLE property_group (id TEXT PRIMARY KEY, position INTEGER NOT NULL CHECK(position>=0)) STRICT;
CREATE TABLE technical_property (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('text','integer','decimal','boolean','choice','compound')),
  storage TEXT NOT NULL CHECK(storage IN ('technical','net_kg')), archived_at TEXT,
  CHECK((storage='net_kg')=(id='9a524d1a-c419-4a60-b9c3-565b5957fec3')),
  CHECK(storage='technical' OR kind='decimal'), UNIQUE(id,kind,storage)
) STRICT;
CREATE TABLE property_version (
  property_id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0),
  kind TEXT NOT NULL, storage TEXT NOT NULL,
  quantity_id TEXT REFERENCES quantity(id), multiple INTEGER NOT NULL DEFAULT 0 CHECK(multiple IN (0,1)),
  translatable INTEGER NOT NULL DEFAULT 0 CHECK(translatable IN (0,1) AND (kind='text' OR translatable=0)),
  display_precision INTEGER CHECK(display_precision>=0 AND kind IN ('integer','decimal')),
  numeric_form TEXT CHECK(numeric_form IN ('single','range','comparison','tolerance') AND kind IN ('integer','decimal')),
  CHECK(quantity_id IS NULL OR kind IN ('integer','decimal')),
  PRIMARY KEY(property_id,version), UNIQUE(property_id,version,quantity_id),
  UNIQUE(property_id,version,kind,storage,multiple),
  FOREIGN KEY(property_id,kind,storage) REFERENCES technical_property(id,kind,storage)
) STRICT;
CREATE TABLE property_unit (
  property_id TEXT NOT NULL, version INTEGER NOT NULL, quantity_id TEXT NOT NULL, unit_id TEXT NOT NULL,
  PRIMARY KEY(property_id,version,unit_id),
  FOREIGN KEY(property_id,version,quantity_id) REFERENCES property_version(property_id,version,quantity_id),
  FOREIGN KEY(quantity_id,unit_id) REFERENCES unit(quantity_id,id)
) STRICT;
CREATE TABLE property_rule (
  id TEXT PRIMARY KEY, property_id TEXT NOT NULL REFERENCES technical_property(id),
  family_id TEXT REFERENCES family(id), article_id TEXT REFERENCES article(id),
  mode TEXT NOT NULL CHECK(mode IN ('add','override','exclude')),
  CHECK(family_id IS NULL OR article_id IS NULL), UNIQUE(id,property_id)
) STRICT;
CREATE UNIQUE INDEX default_rule ON property_rule(property_id) WHERE family_id IS NULL AND article_id IS NULL;
CREATE UNIQUE INDEX family_rule ON property_rule(property_id,family_id) WHERE family_id IS NOT NULL;
CREATE UNIQUE INDEX article_rule ON property_rule(property_id,article_id) WHERE article_id IS NOT NULL;
CREATE TABLE rule_setting (
  rule_id TEXT NOT NULL, property_id TEXT NOT NULL, version INTEGER NOT NULL,
  setting TEXT NOT NULL CHECK(setting IN ('group','unit','requirement','position','kpi')),
  reset INTEGER NOT NULL DEFAULT 0 CHECK(reset IN (0,1)),
  group_id TEXT REFERENCES property_group(id), unit_id TEXT,
  requirement TEXT CHECK(requirement IN ('required','expected','optional','na')),
  position INTEGER CHECK(position>=0), kpi INTEGER CHECK(kpi IN (0,1)),
  CHECK((group_id IS NOT NULL)=(setting='group' AND NOT reset)
    AND (unit_id IS NOT NULL)=(setting='unit' AND NOT reset)
    AND (requirement IS NOT NULL)=(setting='requirement' AND NOT reset)
    AND (position IS NOT NULL)=(setting='position' AND NOT reset)
    AND (kpi IS NOT NULL)=(setting='kpi' AND NOT reset)),
  PRIMARY KEY(rule_id,setting),
  FOREIGN KEY(rule_id,property_id) REFERENCES property_rule(id,property_id),
  FOREIGN KEY(property_id,version) REFERENCES property_version(property_id,version),
  FOREIGN KEY(property_id,version,unit_id) REFERENCES property_unit(property_id,version,unit_id)
) STRICT;
CREATE TABLE property_occurrence (
  id TEXT PRIMARY KEY, article_id TEXT NOT NULL REFERENCES article(id),
  property_id TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, kind TEXT NOT NULL,
  storage TEXT NOT NULL DEFAULT 'technical' CHECK(storage='technical'),
  multiple INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL CHECK(position>=0 AND (multiple=1 OR position=0)),
  UNIQUE(article_id,property_id,position), UNIQUE(id,property_id,version,kind),
  FOREIGN KEY(property_id,version,kind,storage,multiple) REFERENCES property_version(property_id,version,kind,storage,multiple)
) STRICT;
CREATE TABLE property_cell (
  id TEXT PRIMARY KEY, occurrence_id TEXT NOT NULL UNIQUE, property_id TEXT NOT NULL,
  version INTEGER NOT NULL, kind TEXT NOT NULL CHECK(kind<>'compound'),
  UNIQUE(id,property_id,version,kind),
  FOREIGN KEY(occurrence_id,property_id,version,kind) REFERENCES property_occurrence(id,property_id,version,kind)
) STRICT;
CREATE TABLE numeric_value (
  cell_id TEXT PRIMARY KEY, property_id TEXT NOT NULL, version INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('integer','decimal')),
  original ANY NOT NULL CHECK((kind='integer' AND typeof(original)='integer') OR
    (kind='decimal' AND typeof(original) IN ('integer','real') AND original BETWEEN -1.7976931348623157e308 AND 1.7976931348623157e308)),
  input_text TEXT, unit_id TEXT NOT NULL, conversion_version INTEGER NOT NULL,
  CHECK(property_id<>'270947b8-8798-45d2-8d55-12507d8fe2fa' OR original>=0),
  FOREIGN KEY(cell_id,property_id,version,kind) REFERENCES property_cell(id,property_id,version,kind),
  FOREIGN KEY(property_id,version,unit_id) REFERENCES property_unit(property_id,version,unit_id),
  FOREIGN KEY(unit_id,conversion_version) REFERENCES unit_conversion(unit_id,version)
) STRICT;
CREATE TABLE property_label (
  property_id TEXT NOT NULL REFERENCES technical_property(id), locale TEXT NOT NULL CHECK(trim(locale)<>''),
  label TEXT NOT NULL CHECK(trim(label)<>''), state TEXT NOT NULL DEFAULT 'current' CHECK(state IN ('current','draft','outdated')),
  PRIMARY KEY(property_id,locale)
) STRICT;
CREATE TABLE group_label (
  group_id TEXT NOT NULL REFERENCES property_group(id), locale TEXT NOT NULL CHECK(trim(locale)<>''),
  label TEXT NOT NULL CHECK(trim(label)<>''), state TEXT NOT NULL DEFAULT 'current' CHECK(state IN ('current','draft','outdated')),
  PRIMARY KEY(group_id,locale)
) STRICT;
CREATE TABLE quantity_label (
  quantity_id TEXT NOT NULL REFERENCES quantity(id), locale TEXT NOT NULL CHECK(trim(locale)<>''),
  label TEXT NOT NULL CHECK(trim(label)<>''), state TEXT NOT NULL DEFAULT 'current' CHECK(state IN ('current','draft','outdated')),
  PRIMARY KEY(quantity_id,locale)
) STRICT;
CREATE TABLE unit_label (
  unit_id TEXT NOT NULL REFERENCES unit(id), locale TEXT NOT NULL CHECK(trim(locale)<>''),
  label TEXT NOT NULL CHECK(trim(label)<>''), state TEXT NOT NULL DEFAULT 'current' CHECK(state IN ('current','draft','outdated')),
  PRIMARY KEY(unit_id,locale)
) STRICT;
INSERT INTO property_group VALUES('28779e47-f375-4e20-95c3-67b6a983d8c8',0);
INSERT INTO group_label(group_id,locale,label) VALUES('28779e47-f375-4e20-95c3-67b6a983d8c8','fr','Électricité'),('28779e47-f375-4e20-95c3-67b6a983d8c8','en','Electrical');
INSERT INTO quantity VALUES('b10b4c8f-f65d-4849-abb4-5b119d343d36','972e3418-823b-4435-8b57-5ad58801f134');
INSERT INTO unit VALUES('972e3418-823b-4435-8b57-5ad58801f134','b10b4c8f-f65d-4849-abb4-5b119d343d36','ohm','Ω');
INSERT INTO unit_conversion VALUES('972e3418-823b-4435-8b57-5ad58801f134',1,1,0);
INSERT INTO technical_property VALUES('270947b8-8798-45d2-8d55-12507d8fe2fa','decimal','technical',NULL);
INSERT INTO property_version(property_id,version,kind,storage,quantity_id,numeric_form)
 VALUES('270947b8-8798-45d2-8d55-12507d8fe2fa',1,'decimal','technical','b10b4c8f-f65d-4849-abb4-5b119d343d36','single');
INSERT INTO property_unit VALUES('270947b8-8798-45d2-8d55-12507d8fe2fa',1,'b10b4c8f-f65d-4849-abb4-5b119d343d36','972e3418-823b-4435-8b57-5ad58801f134');
INSERT INTO property_label(property_id,locale,label) VALUES('270947b8-8798-45d2-8d55-12507d8fe2fa','fr','Impédance'),('270947b8-8798-45d2-8d55-12507d8fe2fa','en','Impedance');
INSERT INTO quantity_label(quantity_id,locale,label) VALUES('b10b4c8f-f65d-4849-abb4-5b119d343d36','fr','Impédance électrique'),('b10b4c8f-f65d-4849-abb4-5b119d343d36','en','Electrical impedance');
INSERT INTO unit_label(unit_id,locale,label) VALUES('972e3418-823b-4435-8b57-5ad58801f134','fr','Ohm'),('972e3418-823b-4435-8b57-5ad58801f134','en','Ohm');
INSERT INTO quantity VALUES('668af33e-84f0-49f7-b385-12ddaa25ea41','65b9be89-5b9e-4640-87f0-4edaa43b3853');
INSERT INTO unit VALUES('65b9be89-5b9e-4640-87f0-4edaa43b3853','668af33e-84f0-49f7-b385-12ddaa25ea41','kg','kg');
INSERT INTO unit_conversion VALUES('65b9be89-5b9e-4640-87f0-4edaa43b3853',1,1,0);
INSERT INTO technical_property VALUES('9a524d1a-c419-4a60-b9c3-565b5957fec3','decimal','net_kg',NULL);
INSERT INTO property_version(property_id,version,kind,storage,quantity_id,numeric_form)
 VALUES('9a524d1a-c419-4a60-b9c3-565b5957fec3',1,'decimal','net_kg','668af33e-84f0-49f7-b385-12ddaa25ea41','single');
INSERT INTO property_unit VALUES('9a524d1a-c419-4a60-b9c3-565b5957fec3',1,'668af33e-84f0-49f7-b385-12ddaa25ea41','65b9be89-5b9e-4640-87f0-4edaa43b3853');
INSERT INTO property_label(property_id,locale,label) VALUES('9a524d1a-c419-4a60-b9c3-565b5957fec3','fr','Poids net'),('9a524d1a-c419-4a60-b9c3-565b5957fec3','en','Net weight');
INSERT INTO quantity_label(quantity_id,locale,label) VALUES('668af33e-84f0-49f7-b385-12ddaa25ea41','fr','Masse'),('668af33e-84f0-49f7-b385-12ddaa25ea41','en','Mass');
INSERT INTO unit_label(unit_id,locale,label) VALUES('65b9be89-5b9e-4640-87f0-4edaa43b3853','fr','Kilogramme'),('65b9be89-5b9e-4640-87f0-4edaa43b3853','en','Kilogram');
INSERT INTO property_rule(id,property_id,mode) VALUES('51fa301a-315c-49a4-87c1-69c20ea1d48b','270947b8-8798-45d2-8d55-12507d8fe2fa','add');
INSERT INTO rule_setting(rule_id,property_id,version,setting,requirement)
 SELECT id,property_id,1,'requirement','optional' FROM property_rule;
INSERT INTO rule_setting(rule_id,property_id,version,setting,group_id)
 SELECT r.id,r.property_id,1,'group',g.id FROM property_rule r CROSS JOIN property_group g;
INSERT INTO rule_setting(rule_id,property_id,version,setting,unit_id)
 SELECT r.id,r.property_id,1,'unit',u.unit_id FROM property_rule r JOIN property_unit u USING(property_id);

CREATE VIEW article_impedance AS
 SELECT o.article_id,o.id occurrence_id,c.id cell_id,n.original impedance_ohm
 FROM property_occurrence o JOIN property_cell c ON c.occurrence_id=o.id
 JOIN numeric_value n ON n.cell_id=c.id
 WHERE o.property_id='270947b8-8798-45d2-8d55-12507d8fe2fa' AND o.position=0;

INSERT INTO property_occurrence(id,article_id,property_id,kind,position)
 SELECT new_uuid(),article_id,'270947b8-8798-45d2-8d55-12507d8fe2fa','decimal',0
 FROM article_measure WHERE impedance_ohm IS NOT NULL;
INSERT INTO property_cell SELECT new_uuid(),id,property_id,version,kind FROM property_occurrence;
INSERT INTO numeric_value(cell_id,property_id,version,kind,original,unit_id,conversion_version)
 SELECT c.id,c.property_id,c.version,c.kind,m.impedance_ohm,u.unit_id,1
 FROM property_cell c JOIN property_occurrence o ON o.id=c.occurrence_id
 JOIN article_measure m ON m.article_id=o.article_id
 JOIN property_unit u ON u.property_id=c.property_id AND u.version=c.version;

CREATE TEMP TABLE transfer_check(ok INTEGER NOT NULL CHECK(ok=1));
INSERT INTO transfer_check SELECT
 NOT EXISTS(SELECT article_id,impedance_ohm FROM article_measure WHERE impedance_ohm IS NOT NULL
            EXCEPT SELECT article_id,impedance_ohm FROM article_impedance)
 AND NOT EXISTS(SELECT article_id,impedance_ohm FROM article_impedance
            EXCEPT SELECT article_id,impedance_ohm FROM article_measure WHERE impedance_ohm IS NOT NULL);
DROP TABLE temp.transfer_check;
ALTER TABLE article_measure DROP COLUMN impedance_ohm;
