BEGIN;
-- SHARED SCHEMA
ALTER TABLE drivers ADD COLUMN licence_class text NOT NULL DEFAULT '';
ALTER TABLE drivers ADD COLUMN licence_authority text NOT NULL DEFAULT '';
ALTER TABLE drivers ADD COLUMN licence_issue text;
ALTER TABLE drivers ADD COLUMN joined_at text;
ALTER TABLE vehicles ADD COLUMN joined_at text;
ALTER TABLE staff_profiles ADD COLUMN joined_at text;
-- END SHARED SCHEMA
COMMIT;
