BEGIN;
-- SHARED SCHEMA
ALTER TABLE vehicle_service_records ADD COLUMN document_id text REFERENCES resource_documents(id);
ALTER TABLE vehicle_service_records ADD COLUMN service_type text NOT NULL DEFAULT 'General';
-- END SHARED SCHEMA
COMMIT;
