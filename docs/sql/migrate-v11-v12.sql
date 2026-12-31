CREATE TABLE article_logistics_profile(
 article_id TEXT PRIMARY KEY REFERENCES article(id),
 revision INTEGER NOT NULL CHECK(revision>0),
 profile TEXT NOT NULL CHECK(json_valid(profile)),
 CHECK(json_type(profile,'$.version')='integer' AND json_extract(profile,'$.version')=1)
) STRICT;
CREATE TRIGGER article_logistics_profile_revision BEFORE UPDATE OF revision ON article_logistics_profile
WHEN NEW.revision<>OLD.revision+1
BEGIN SELECT RAISE(ABORT,'Invalid logistics profile revision'); END;
CREATE TRIGGER article_logistics_profile_no_delete BEFORE DELETE ON article_logistics_profile
BEGIN SELECT RAISE(ABORT,'Logistics profile identity is permanent'); END;
PRAGMA user_version=12;
