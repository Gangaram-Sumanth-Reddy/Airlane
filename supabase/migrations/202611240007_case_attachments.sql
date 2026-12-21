BEGIN;
-- SHARED SCHEMA
CREATE TABLE support_attachments (id text PRIMARY KEY,case_id text NOT NULL REFERENCES support_cases(id),document_type text NOT NULL, reference text NOT NULL,file_name text NOT NULL,mime text NOT NULL,file_data text NOT NULL,created_at text NOT NULL,created_by text NOT NULL);
CREATE INDEX case_attachments_by_case ON support_attachments(case_id,created_at);
-- END SHARED SCHEMA
ALTER TABLE support_attachments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON support_attachments FROM PUBLIC,anon,authenticated;
COMMIT;
