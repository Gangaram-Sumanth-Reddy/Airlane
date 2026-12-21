BEGIN;
-- SHARED SCHEMA
ALTER TABLE passengers ADD COLUMN created_at text;
ALTER TABLE passengers ADD COLUMN auth_subject text;
UPDATE passengers SET auth_subject=id;
CREATE UNIQUE INDEX passenger_verified_subject ON passengers(auth_subject);
ALTER TABLE drivers ADD COLUMN address text NOT NULL DEFAULT '';
ALTER TABLE vehicles ADD COLUMN manufacturer text NOT NULL DEFAULT '';
ALTER TABLE vehicles ADD COLUMN model_year integer;
ALTER TABLE vehicles ADD COLUMN colour text NOT NULL DEFAULT '';
ALTER TABLE vehicles ADD COLUMN seats integer;
ALTER TABLE vehicles ADD COLUMN luggage integer;
ALTER TABLE vehicles ADD COLUMN fuel text NOT NULL DEFAULT '';
ALTER TABLE staff_profiles ADD COLUMN department text NOT NULL DEFAULT '';
ALTER TABLE support_cases ADD COLUMN priority text NOT NULL DEFAULT 'Normal' CHECK(priority IN ('Low','Normal','High','Urgent'));
ALTER TABLE resource_documents ADD COLUMN verification text NOT NULL DEFAULT 'Pending' CHECK(verification IN ('Pending','Verified','Rejected'));
ALTER TABLE resource_documents ADD COLUMN verified_by text;
ALTER TABLE resource_documents ADD COLUMN verified_at text;
ALTER TABLE resource_documents ADD COLUMN replaced_by text REFERENCES resource_documents(id);
ALTER TABLE vehicle_service_records ADD COLUMN cost_inr integer CHECK(cost_inr>=0);
ALTER TABLE testimonials ADD COLUMN featured integer NOT NULL DEFAULT 0;
ALTER TABLE testimonials ADD COLUMN display_order integer NOT NULL DEFAULT 0;
CREATE TABLE content_versions (
  id text PRIMARY KEY, page_id text NOT NULL REFERENCES site_content(id), version integer NOT NULL,
  title text NOT NULL, body text NOT NULL, seo_title text NOT NULL, seo_description text NOT NULL,
  state text NOT NULL CHECK(state IN ('Draft','Published','Unpublished')), actor text NOT NULL, created_at text NOT NULL,
  UNIQUE(page_id,version)
);
CREATE TABLE role_permissions (
  role text NOT NULL, module text NOT NULL, permissions text NOT NULL, PRIMARY KEY(role,module)
);
CREATE TABLE audit_changes (event_id text PRIMARY KEY REFERENCES audit_events(id), before_values text NOT NULL, after_values text NOT NULL);
CREATE TABLE whatsapp_launches (id text PRIMARY KEY, booking_id text NOT NULL REFERENCES bookings(id), actor text NOT NULL, created_at text NOT NULL);
CREATE INDEX whatsapp_booking_history ON whatsapp_launches(booking_id,created_at);
CREATE INDEX passenger_booking_history ON bookings(passenger_id,date);
-- END SHARED SCHEMA
ALTER TABLE content_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_launches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON content_versions,role_permissions,audit_changes,whatsapp_launches FROM PUBLIC,anon,authenticated;
COMMIT;
