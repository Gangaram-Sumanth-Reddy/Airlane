BEGIN;
-- SHARED SCHEMA
ALTER TABLE notification_outbox ADD COLUMN reply_to text;
DROP INDEX template_active;
CREATE UNIQUE INDEX template_active ON notification_templates(event) WHERE active=1 AND event<>'custom';
-- END SHARED SCHEMA
COMMIT;
