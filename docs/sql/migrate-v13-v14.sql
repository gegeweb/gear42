ALTER TABLE brand ADD COLUMN official_domain TEXT
  CHECK(official_domain IS NULL OR (trim(official_domain)<>'' AND official_domain=lower(trim(official_domain))));

CREATE TABLE enrichment_session (
 id TEXT PRIMARY KEY,
 article_id TEXT NOT NULL REFERENCES article(id),
 base_revision INTEGER NOT NULL CHECK(base_revision>0),
 status TEXT NOT NULL CHECK(status IN ('preview','partially_decided','completed','cancelled','failed')),
 search_provider TEXT NOT NULL CHECK(trim(search_provider)<>''),
 extraction_provider TEXT NOT NULL CHECK(trim(extraction_provider)<>''),
 model TEXT NOT NULL CHECK(trim(model)<>''),
 created_at TEXT NOT NULL,
 usage TEXT NOT NULL CHECK(json_valid(usage)),
 query_digest TEXT NOT NULL CHECK(trim(query_digest)<>'')
) STRICT;
CREATE INDEX enrichment_article ON enrichment_session(article_id,created_at DESC);

CREATE TABLE enrichment_source (
 id TEXT PRIMARY KEY,
 session_id TEXT NOT NULL REFERENCES enrichment_session(id),
 source_index INTEGER NOT NULL CHECK(source_index>=0),
 url TEXT NOT NULL CHECK(length(url)<=4096),
 title TEXT NOT NULL CHECK(length(title)<=1000),
 excerpt TEXT NOT NULL CHECK(length(excerpt)<=5000),
 consulted_at TEXT NOT NULL,
 content_hash TEXT NOT NULL CHECK(length(content_hash)=64),
 search_provider TEXT NOT NULL
) STRICT;
CREATE INDEX enrichment_source_session ON enrichment_source(session_id);

CREATE TABLE enrichment_proposal (
 id TEXT PRIMARY KEY,
 session_id TEXT NOT NULL REFERENCES enrichment_session(id),
 property_id TEXT NOT NULL REFERENCES technical_property(id),
 role_id TEXT,
 status TEXT NOT NULL CHECK(status IN ('found','absent','ambiguous','contradictory','not_applicable')),
 candidate TEXT CHECK(candidate IS NULL OR json_valid(candidate)),
 source_ids TEXT NOT NULL CHECK(json_valid(source_ids) AND json_type(source_ids)='array'),
 uncertainty TEXT NOT NULL CHECK(uncertainty IN ('low','medium','high')),
 explanation TEXT NOT NULL,
 created_at TEXT NOT NULL
) STRICT;
CREATE INDEX enrichment_proposal_session ON enrichment_proposal(session_id);

CREATE TABLE enrichment_decision (
 id TEXT PRIMARY KEY,
 proposal_id TEXT NOT NULL REFERENCES enrichment_proposal(id),
 action TEXT NOT NULL CHECK(action IN ('accept','correct','reject','defer')),
 decided_at TEXT NOT NULL,
 corrected_candidate TEXT CHECK(corrected_candidate IS NULL OR json_valid(corrected_candidate)),
 resulting_article_revision INTEGER,
 reason TEXT,
 CHECK((action IN ('accept','correct') AND resulting_article_revision IS NOT NULL)
    OR (action IN ('reject','defer') AND resulting_article_revision IS NULL))
) STRICT;
CREATE INDEX enrichment_decision_proposal ON enrichment_decision(proposal_id,decided_at);

CREATE TRIGGER enrichment_source_no_update BEFORE UPDATE ON enrichment_source
BEGIN SELECT RAISE(ABORT,'Immutable enrichment source'); END;
CREATE TRIGGER enrichment_proposal_no_update BEFORE UPDATE ON enrichment_proposal
BEGIN SELECT RAISE(ABORT,'Immutable enrichment proposal'); END;
CREATE TRIGGER enrichment_decision_no_update BEFORE UPDATE ON enrichment_decision
BEGIN SELECT RAISE(ABORT,'Append-only enrichment decision'); END;

PRAGMA user_version=14;
