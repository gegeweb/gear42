-- Keep v4 values while allowing non-numeric definitions with NULL numeric settings.
CREATE TEMP TABLE saved_numeric AS SELECT property_id,version,display_precision,numeric_form FROM property_version;
ALTER TABLE property_version DROP COLUMN display_precision;
ALTER TABLE property_version DROP COLUMN numeric_form;
ALTER TABLE property_version ADD COLUMN display_precision INTEGER
 CHECK(display_precision IS NULL OR (display_precision>=0 AND kind IN ('integer','decimal')));
ALTER TABLE property_version ADD COLUMN numeric_form TEXT
 CHECK(numeric_form IS NULL OR (numeric_form IN ('single','range','comparison','tolerance') AND kind IN ('integer','decimal')));
UPDATE property_version AS v SET display_precision=s.display_precision,numeric_form=s.numeric_form
 FROM saved_numeric s WHERE s.property_id=v.property_id AND s.version=v.version;
DROP TABLE temp.saved_numeric;

CREATE TABLE value_list (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(trim(code)<>''),
  extensible INTEGER NOT NULL CHECK(extensible IN (0,1)),
  position INTEGER NOT NULL CHECK(position>=0), archived INTEGER NOT NULL CHECK(archived IN (0,1))
) STRICT;
CREATE TABLE list_option (
  id TEXT PRIMARY KEY, list_id TEXT NOT NULL REFERENCES value_list(id),
  code TEXT NOT NULL COLLATE NOCASE CHECK(trim(code)<>''), position INTEGER NOT NULL CHECK(position>=0),
  archived INTEGER NOT NULL CHECK(archived IN (0,1)), merged_into TEXT,
  UNIQUE(list_id,code), UNIQUE(list_id,id),
  CHECK(merged_into IS NULL OR (archived=1 AND merged_into<>id)),
  FOREIGN KEY(list_id,merged_into) REFERENCES list_option(list_id,id)
) STRICT;
CREATE TABLE dictionary_label (
  list_id TEXT REFERENCES value_list(id), option_id TEXT REFERENCES list_option(id),
  locale TEXT NOT NULL CHECK(locale IN ('fr','en')), label TEXT NOT NULL CHECK(trim(label)<>''),
  state TEXT NOT NULL CHECK(state IN ('current','draft','outdated')),
  CHECK((list_id IS NULL)<>(option_id IS NULL)), UNIQUE(list_id,locale), UNIQUE(option_id,locale)
) STRICT;
CREATE TABLE property_details (
  property_id TEXT PRIMARY KEY REFERENCES technical_property(id),
  code TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(trim(code)<>''),
  group_id TEXT REFERENCES property_group(id)
) STRICT;
INSERT INTO property_details SELECT id,CASE storage WHEN 'net_kg' THEN 'net_kg'
 WHEN 'technical' THEN CASE id WHEN '270947b8-8798-45d2-8d55-12507d8fe2fa' THEN 'nominal_impedance' ELSE id END END,
 (SELECT group_id FROM rule_setting s WHERE s.property_id=p.id AND setting='group' LIMIT 1)
 FROM technical_property p;
CREATE TABLE dictionary_alias (
  id TEXT PRIMARY KEY, property_id TEXT REFERENCES technical_property(id),
  list_id TEXT REFERENCES value_list(id), option_id TEXT REFERENCES list_option(id),
  locale TEXT NOT NULL CHECK(locale IN ('fr','en')), alias TEXT NOT NULL CHECK(trim(alias)<>''),
  CHECK((property_id IS NOT NULL)+(list_id IS NOT NULL)+(option_id IS NOT NULL)=1)
) STRICT;
CREATE TABLE property_list (
  property_id TEXT NOT NULL, version INTEGER NOT NULL, list_id TEXT NOT NULL REFERENCES value_list(id),
  PRIMARY KEY(property_id,version), UNIQUE(property_id,version,list_id),
  FOREIGN KEY(property_id,version) REFERENCES property_version(property_id,version)
) STRICT;
CREATE TABLE option_exclusion (
  id TEXT PRIMARY KEY, list_id TEXT NOT NULL, option_id TEXT NOT NULL,
  property_id TEXT, version INTEGER, family_id TEXT REFERENCES family(id),
  CHECK((property_id IS NULL)=(version IS NULL)),
  CHECK(property_id IS NOT NULL OR family_id IS NOT NULL),
  FOREIGN KEY(list_id,option_id) REFERENCES list_option(list_id,id),
  FOREIGN KEY(property_id,version,list_id) REFERENCES property_list(property_id,version,list_id)
) STRICT;
CREATE UNIQUE INDEX option_scope ON option_exclusion(option_id,ifnull(property_id,''),ifnull(family_id,''));
CREATE TABLE choice_value (
  cell_id TEXT PRIMARY KEY, property_id TEXT NOT NULL, version INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'choice' CHECK(kind='choice'), list_id TEXT NOT NULL, option_id TEXT NOT NULL,
  FOREIGN KEY(cell_id,property_id,version,kind) REFERENCES property_cell(id,property_id,version,kind),
  FOREIGN KEY(property_id,version,list_id) REFERENCES property_list(property_id,version,list_id),
  FOREIGN KEY(list_id,option_id) REFERENCES list_option(list_id,id)
) STRICT;
CREATE VIEW resolved_choice AS SELECT v.*,coalesce(o.merged_into,o.id) effective_id
 FROM choice_value v JOIN list_option o ON o.id=v.option_id;
