CREATE TABLE enrichment_discovery_proposal (
 id TEXT PRIMARY KEY,
 session_id TEXT NOT NULL REFERENCES enrichment_session(id),
 label TEXT NOT NULL CHECK(length(trim(label)) BETWEEN 1 AND 160),
 candidate TEXT NOT NULL CHECK(json_valid(candidate)),
 source_ids TEXT NOT NULL CHECK(json_valid(source_ids) AND json_type(source_ids)='array'),
 uncertainty TEXT NOT NULL CHECK(uncertainty IN ('low','medium','high')),
 created_at TEXT NOT NULL
) STRICT;
CREATE INDEX enrichment_discovery_session ON enrichment_discovery_proposal(session_id);

CREATE TABLE enrichment_discovery_decision (
 id TEXT PRIMARY KEY,
 proposal_id TEXT NOT NULL REFERENCES enrichment_discovery_proposal(id),
 action TEXT NOT NULL CHECK(action IN ('accept','correct','map','create','reject','defer')),
 target_property_id TEXT REFERENCES technical_property(id),
 created_property_id TEXT REFERENCES technical_property(id),
 decided_at TEXT NOT NULL,
 candidate TEXT CHECK(candidate IS NULL OR json_valid(candidate)),
 resulting_article_revision INTEGER,
 reason TEXT,
 CHECK((action IN ('accept','correct','map','create') AND resulting_article_revision IS NOT NULL)
    OR (action IN ('reject','defer') AND resulting_article_revision IS NULL))
) STRICT;
CREATE INDEX enrichment_discovery_decision_proposal ON enrichment_discovery_decision(proposal_id,decided_at);

CREATE TRIGGER enrichment_discovery_proposal_no_update BEFORE UPDATE ON enrichment_discovery_proposal
BEGIN SELECT RAISE(ABORT,'Immutable discovered enrichment proposal'); END;
CREATE TRIGGER enrichment_discovery_decision_no_update BEFORE UPDATE ON enrichment_discovery_decision
BEGIN SELECT RAISE(ABORT,'Append-only discovered enrichment decision'); END;

PRAGMA user_version=15;
