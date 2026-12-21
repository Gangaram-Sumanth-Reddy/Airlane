BEGIN;
-- SHARED SCHEMA
CREATE TABLE fare_redemptions (booking_id text PRIMARY KEY REFERENCES bookings(id), rate_id text NOT NULL REFERENCES rates(id), coupon text NOT NULL, discount integer NOT NULL CHECK(discount>=0));
CREATE INDEX redemptions_by_rate ON fare_redemptions(rate_id);
ALTER TABLE site_content ADD COLUMN presentation text NOT NULL DEFAULT '{}';
ALTER TABLE content_versions ADD COLUMN presentation text NOT NULL DEFAULT '{}';
-- END SHARED SCHEMA
ALTER TABLE fare_redemptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON fare_redemptions FROM PUBLIC,anon,authenticated;
COMMIT;
