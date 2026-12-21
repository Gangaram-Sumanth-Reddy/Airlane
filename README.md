# Airlane

Airlane connects the Bengaluru airport booking website and the staff operations portal. Both use the same booking reference, fare snapshot and driver assignment history.

## Run locally

Use Node.js 24 or newer and npm.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open the [passenger website](http://127.0.0.1:3000) or the [staff portal](http://127.0.0.1:3000/admin). Local development creates a SQLite database in `.data/`. Set `AIRLANE_ADMIN_PASSWORD` and `AIRLANE_SESSION_SECRET` for first-time staff setup. An existing installation can keep its local environment file.

To populate Booking Management for a local demo, open the staff portal once and run `npm run seed:demo-bookings`. This adds 20 fictional rides dated around the day of setup, with passenger profiles and driver assignments. You can find them by searching for `ALN-DEMO` in Advanced filters. Running the command again preserves existing rides and edits.

## Passenger bookings

Passengers verify their mobile by SMS, complete their profile, book an airport ride and view its status and assigned driver across devices. Stored bookings retain their quoted fare. Existing guest rides can be linked to a verified mobile using the booking reference. Local development without a phone provider supports guest checkout. Production requires mobile verification.

## Staff operations

The portal connects booking management, dispatch, fleet, passengers, communications, support and administration. Named staff manage assignments and replacements. Dispatch prepares WhatsApp messages for staff to send. Nine Resend template types cover account welcome, the booking lifecycle, reminders and staff-authored messages. Approved passenger reviews and published website copy appear on the passenger site.

See the [18-module delivery report](ADMIN-PORTAL-DELIVERY.md) for implemented workflows, verification and release status. The [deployment guide](DEPLOYMENT.md) covers migrations, staff setup, phone verification, message delivery, scheduling and staging acceptance. The [API reference](API.md) documents application endpoints, and the [product specification](ADMIN-PORTAL-DESIGN.md) records the original phased design.
# Airlane
