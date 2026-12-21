BEGIN;
-- SHARED SCHEMA
ALTER TABLE bookings ADD COLUMN fare_breakdown text;
CREATE TABLE vehicle_service_records (
  id text PRIMARY KEY, vehicle_id text NOT NULL REFERENCES vehicles(id), serviced_on text NOT NULL,
  description text NOT NULL, next_service_on text, actor text NOT NULL, created_at text NOT NULL
);
CREATE INDEX vehicle_service_history ON vehicle_service_records(vehicle_id,serviced_on);
-- END SHARED SCHEMA
ALTER TABLE vehicle_service_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON vehicle_service_records FROM PUBLIC,anon,authenticated;
COMMIT;
