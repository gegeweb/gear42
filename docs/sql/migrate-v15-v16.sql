BEGIN IMMEDIATE;
DELETE FROM rule_limits
 WHERE rule_id IN (
   SELECT id FROM property_rule
   WHERE property_id='270947b8-8798-45d2-8d55-12507d8fe2fa'
     AND family_id IS NULL AND article_id IS NULL AND mode='add'
 );
DELETE FROM rule_setting
 WHERE rule_id IN (
   SELECT id FROM property_rule
   WHERE property_id='270947b8-8798-45d2-8d55-12507d8fe2fa'
     AND family_id IS NULL AND article_id IS NULL AND mode='add'
 );
DELETE FROM property_rule
 WHERE property_id='270947b8-8798-45d2-8d55-12507d8fe2fa'
   AND family_id IS NULL AND article_id IS NULL AND mode='add';
PRAGMA user_version=16;
COMMIT;
