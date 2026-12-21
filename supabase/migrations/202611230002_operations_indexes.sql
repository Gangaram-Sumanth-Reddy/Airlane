BEGIN;
-- SHARED SCHEMA
ALTER TABLE drivers ADD COLUMN email text NOT NULL DEFAULT '';
CREATE TABLE roles (name text PRIMARY KEY);
INSERT INTO roles VALUES ('Super Admin'),('Operations'),('Booking'),('Fleet'),('Support'),('Finance');
CREATE INDEX driver_status_name ON drivers(status,name);
CREATE INDEX vehicle_status_category ON vehicles(status,category);
CREATE INDEX assignments_booking_history ON booking_assignments(booking_id,assigned_at);
CREATE INDEX delivery_attempts_by_job ON delivery_attempts(job_id,attempt);
CREATE INDEX receipts_by_provider ON delivery_receipts(provider_id,created_at);
CREATE INDEX support_queue ON support_cases(status,created_at);
CREATE INDEX limits_expiry ON request_limits(expires_at);
-- END SHARED SCHEMA
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON roles FROM PUBLIC, anon, authenticated;
ALTER TABLE staff_profiles ADD FOREIGN KEY(role) REFERENCES roles(name);
ALTER TABLE booking_assignments ADD FOREIGN KEY(assigned_by) REFERENCES staff_profiles(id);
ALTER TABLE rates ADD FOREIGN KEY(proposed_by) REFERENCES staff_profiles(id);
ALTER TABLE rates ADD FOREIGN KEY(approved_by) REFERENCES staff_profiles(id);
COMMIT;
