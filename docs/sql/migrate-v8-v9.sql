CREATE TABLE image_asset (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL REFERENCES article(id),
  hash TEXT NOT NULL,
  thumbnail BLOB NOT NULL,
  preview BLOB NOT NULL,
  UNIQUE(article_id,id)
) STRICT;

CREATE TABLE article_image (
  article_id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  source TEXT NOT NULL,
  credit TEXT NOT NULL,
  rights TEXT NOT NULL CHECK(rights IN ('unknown','allowed','denied')),
  FOREIGN KEY(article_id,asset_id) REFERENCES image_asset(article_id,id)
) STRICT;
