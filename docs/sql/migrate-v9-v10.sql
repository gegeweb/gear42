CREATE TABLE pdf_generation (
 id TEXT PRIMARY KEY,
 article_id TEXT NOT NULL REFERENCES article(id),
 revision INTEGER NOT NULL,
 lang TEXT NOT NULL CHECK(lang IN ('fr','en')),
 template TEXT NOT NULL,
 audience TEXT NOT NULL CHECK(audience IN ('public','internal')),
 created_at TEXT NOT NULL,
 digest TEXT,
 result TEXT NOT NULL CHECK(result IN ('started','saved','cancelled','failed','stale','blocked'))
) STRICT;
CREATE INDEX generation_article ON pdf_generation(article_id,created_at);
