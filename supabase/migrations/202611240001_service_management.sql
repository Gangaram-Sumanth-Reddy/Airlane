BEGIN;
-- SHARED SCHEMA
ALTER TABLE bookings ADD COLUMN trip_started_at text;
ALTER TABLE bookings ADD COLUMN tax_percent numeric NOT NULL DEFAULT 5 CHECK(tax_percent BETWEEN 0 AND 100);
ALTER TABLE passengers ADD COLUMN status text NOT NULL DEFAULT 'Active' CHECK(status IN ('Active','Blocked'));
ALTER TABLE testimonials ADD COLUMN moderation text NOT NULL DEFAULT 'Pending' CHECK(moderation IN ('Pending','Approved','Rejected'));
ALTER TABLE testimonials ADD COLUMN passenger_id text REFERENCES passengers(id);
ALTER TABLE testimonials ADD COLUMN revision integer NOT NULL DEFAULT 1;
CREATE INDEX testimonial_publication ON testimonials(moderation,allow_publication,created_at);
CREATE INDEX testimonial_passenger ON testimonials(passenger_id,created_at);
ALTER TABLE vehicles ADD COLUMN insurance_expiry text;
ALTER TABLE vehicles ADD COLUMN permit_expiry text;
CREATE TABLE resource_documents (
  id text PRIMARY KEY, driver_id text REFERENCES drivers(id), vehicle_id text REFERENCES vehicles(id),
  document_type text NOT NULL, reference text NOT NULL, expires_on text, file_name text NOT NULL,
  mime text NOT NULL, file_data text NOT NULL, created_at text NOT NULL, created_by text NOT NULL,
  CHECK ((driver_id IS NULL) <> (vehicle_id IS NULL))
);
CREATE INDEX document_driver ON resource_documents(driver_id);
CREATE INDEX document_vehicle ON resource_documents(vehicle_id);
CREATE TABLE service_routes (
  id text PRIMARY KEY, airport_id text NOT NULL REFERENCES airports(id), city text NOT NULL,
  location text NOT NULL, distance_km numeric NOT NULL CHECK(distance_km>0),
  travel_minutes integer NOT NULL CHECK(travel_minutes>0), status text NOT NULL CHECK(status IN ('Active','Inactive')),
  revision integer NOT NULL DEFAULT 1, UNIQUE(airport_id,location)
);
ALTER TABLE rates ADD COLUMN rules text NOT NULL DEFAULT '{}';
CREATE TABLE support_notes (
  id text PRIMARY KEY, case_id text NOT NULL REFERENCES support_cases(id), actor text NOT NULL,
  message text NOT NULL, status text NOT NULL, created_at text NOT NULL
);
CREATE INDEX support_case_notes ON support_notes(case_id,created_at);
CREATE TABLE site_content (
  id text PRIMARY KEY, title text NOT NULL DEFAULT '', body text NOT NULL DEFAULT '',
  seo_title text NOT NULL DEFAULT '', seo_description text NOT NULL DEFAULT '',
  published integer NOT NULL DEFAULT 0 CHECK(published IN (0,1)), revision integer NOT NULL DEFAULT 1
);
INSERT INTO site_content(id) VALUES ('home'),('about'),('services'),('faqs'),('terms'),('privacy'),('banner');
CREATE INDEX booking_trip_started ON bookings(status,trip_started_at,date);
-- END SHARED SCHEMA
ALTER TABLE resource_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_content ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON resource_documents,service_routes,support_notes,site_content FROM PUBLIC,anon,authenticated;
COMMIT;
