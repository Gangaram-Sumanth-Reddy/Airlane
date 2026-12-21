BEGIN;
-- SHARED SCHEMA
CREATE TABLE integration_checks (service text PRIMARY KEY,result text NOT NULL,detail text NOT NULL,checked_at text NOT NULL);
-- END SHARED SCHEMA
ALTER TABLE integration_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON integration_checks FROM PUBLIC,anon,authenticated;
COMMIT;
