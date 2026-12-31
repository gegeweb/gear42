-- Exact coefficients supplement the legacy REAL conversion cache.
CREATE TABLE unit_scale (
 unit_id TEXT PRIMARY KEY, version INTEGER NOT NULL DEFAULT 1 CHECK(version=1),
 factor TEXT NOT NULL, offset TEXT NOT NULL, standard INTEGER NOT NULL CHECK(standard IN (0,1)),
 mode TEXT NOT NULL CHECK(mode IN ('linear','temperature','log')),
 FOREIGN KEY(unit_id,version) REFERENCES unit_conversion(unit_id,version)
) STRICT;
CREATE TRIGGER scale_update BEFORE UPDATE ON unit_scale BEGIN
 SELECT RAISE(ABORT,'Immutable scale');
END;
CREATE TRIGGER scale_delete BEFORE DELETE ON unit_scale BEGIN
 SELECT RAISE(ABORT,'Immutable scale');
END;
CREATE TRIGGER standard_conversion BEFORE INSERT ON unit_conversion
 WHEN EXISTS(SELECT 1 FROM unit_scale WHERE unit_id=NEW.unit_id AND standard=1) BEGIN
 SELECT RAISE(ABORT,'Protected conversion');
END;
CREATE TABLE numeric_policy (
 property_id TEXT NOT NULL, version INTEGER NOT NULL,
 form TEXT NOT NULL CHECK(form IN ('single','approx','strict','inclusive','range','tolerance','comparison')),
 delta INTEGER NOT NULL CHECK(delta IN (0,1)), minimum TEXT, maximum TEXT,
 digits INTEGER NOT NULL CHECK(digits BETWEEN 0 AND 34),
 PRIMARY KEY(property_id,version),
 FOREIGN KEY(property_id,version) REFERENCES property_version(property_id,version)
) STRICT;
INSERT INTO numeric_policy SELECT property_id,version,coalesce(numeric_form,'single'),0,NULL,NULL,coalesce(display_precision,6)
 FROM property_version WHERE kind IN ('integer','decimal');
CREATE TABLE measurement_input (
 cell_id TEXT PRIMARY KEY REFERENCES numeric_value(cell_id) ON DELETE CASCADE,
 unit_id TEXT NOT NULL REFERENCES unit_scale(unit_id),
 input_text TEXT NOT NULL CHECK(trim(input_text)<>'')
) STRICT;
CREATE TRIGGER input_quantity BEFORE INSERT ON measurement_input
WHEN NOT EXISTS(SELECT 1 FROM numeric_value n JOIN unit a ON a.id=n.unit_id
 JOIN unit b ON b.quantity_id=a.quantity_id WHERE n.cell_id=NEW.cell_id AND b.id=NEW.unit_id)
BEGIN SELECT RAISE(ABORT,'Incompatible input unit'); END;
CREATE VIEW impedance_source AS SELECT a.article_id,i.unit_id,i.input_text
 FROM article_impedance a JOIN measurement_input i ON i.cell_id=a.cell_id;
