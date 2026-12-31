-- NULL inherits. A cleared maximum explicitly removes an inherited limit.
CREATE TABLE rule_limits (
 rule_id TEXT PRIMARY KEY REFERENCES property_rule(id) ON DELETE CASCADE,
 minimum INTEGER CHECK(minimum>=0), maximum INTEGER CHECK(maximum>=0),
 unlimited INTEGER NOT NULL DEFAULT 0 CHECK(unlimited IN (0,1)),
 reinstated_family TEXT REFERENCES family(id),
 CHECK(maximum IS NULL OR (unlimited=0 AND maximum>=coalesce(minimum,0)))
) STRICT;
CREATE INDEX rule_article ON property_rule(article_id) WHERE article_id IS NOT NULL;
CREATE INDEX rule_family ON property_rule(family_id) WHERE family_id IS NOT NULL;
