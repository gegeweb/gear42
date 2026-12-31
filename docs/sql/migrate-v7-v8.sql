-- Technical answers use the existing article transaction and revision journal.
CREATE TABLE definition_policy (
 property_id TEXT NOT NULL REFERENCES technical_property(id),
 revision INTEGER NOT NULL CHECK(revision>0), policy TEXT NOT NULL CHECK(json_valid(policy)),
 PRIMARY KEY(property_id,revision)
) STRICT;
CREATE TABLE answer_row (
 occurrence_id TEXT PRIMARY KEY REFERENCES property_occurrence(id) ON DELETE CASCADE,
 metadata TEXT NOT NULL CHECK(json_valid(metadata))
) STRICT;
CREATE TABLE answer_cell (
 id TEXT PRIMARY KEY, occurrence_id TEXT NOT NULL REFERENCES answer_row(occurrence_id) ON DELETE CASCADE,
 role_id TEXT NOT NULL, property_id TEXT NOT NULL REFERENCES technical_property(id),
 payload TEXT NOT NULL CHECK(json_valid(payload)), UNIQUE(occurrence_id,role_id)
) STRICT;
CREATE TABLE evidence_version (
 id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0), reference TEXT NOT NULL CHECK(trim(reference)<>''),
 PRIMARY KEY(id,version)
) STRICT;
CREATE TABLE technical_identity (
 id TEXT PRIMARY KEY, article_id TEXT NOT NULL REFERENCES article(id),
 property_id TEXT NOT NULL REFERENCES technical_property(id), parent TEXT NOT NULL, role TEXT NOT NULL
) STRICT;
CREATE TABLE impedance_control (
 article_id TEXT PRIMARY KEY REFERENCES article(id),
 metadata TEXT NOT NULL CHECK(json_valid(metadata))
) STRICT;
CREATE TRIGGER evidence_immutable BEFORE UPDATE ON evidence_version BEGIN
 SELECT RAISE(ABORT,'Immutable evidence');
END;
CREATE TRIGGER evidence_retained BEFORE DELETE ON evidence_version BEGIN
 SELECT RAISE(ABORT,'Retained evidence');
END;
