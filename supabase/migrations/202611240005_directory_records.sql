BEGIN;
-- SHARED SCHEMA
ALTER TABLE airports ADD COLUMN code text NOT NULL DEFAULT '';
ALTER TABLE airports ADD COLUMN city text NOT NULL DEFAULT '';
ALTER TABLE airports ADD COLUMN country text NOT NULL DEFAULT '';
ALTER TABLE airports ADD COLUMN address text NOT NULL DEFAULT '';
CREATE TABLE service_areas (id text PRIMARY KEY, name text NOT NULL, city text NOT NULL, description text NOT NULL DEFAULT '',status text NOT NULL CHECK(status IN ('Active','Inactive')), revision integer NOT NULL DEFAULT 1, UNIQUE(city,name));
CREATE TABLE directory_locations (id text PRIMARY KEY, name text NOT NULL, kind text NOT NULL, city text NOT NULL, address text NOT NULL, latitude real, longitude real, area_id text REFERENCES service_areas(id), status text NOT NULL CHECK(status IN ('Active','Inactive')), revision integer NOT NULL DEFAULT 1, UNIQUE(city,name));
ALTER TABLE service_routes ADD COLUMN location_id text REFERENCES directory_locations(id);
ALTER TABLE support_notes ADD COLUMN visibility text NOT NULL DEFAULT 'Internal';
CREATE TABLE staff_invitations (staff_id text PRIMARY KEY REFERENCES staff_profiles(id), token_hash text NOT NULL UNIQUE, expires_at text NOT NULL, revision integer NOT NULL, created_at text NOT NULL, accepted_at text);
-- END SHARED SCHEMA
ALTER TABLE service_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE directory_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON service_areas,directory_locations,staff_invitations FROM PUBLIC,anon,authenticated;
COMMIT;
