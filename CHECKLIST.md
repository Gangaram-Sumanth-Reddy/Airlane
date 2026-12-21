# Original passenger-site delivery checklist

See the [operations platform delivery report](ADMIN-PORTAL-DELIVERY.md) and [release guide](DEPLOYMENT.md) for the current implementation and launch checks.

- [x] Audit the blank app and identify the JavaScript parse error.
- [x] Establish the Next.js App Router, TypeScript strict mode, Tailwind, dependency lockfile, and local development workflow.
- [x] Build the mobile-first passenger flow, fare view, confirmation, booking history/details, and support.
- [x] Add validated booking APIs, idempotent submission, unique Order IDs, local SQLite development storage, and Supabase production storage/migration.
- [x] Add an authenticated admin console with booking search, date/status filters, status changes, and driver assignment.
- [x] Add Resend retries, delivery receipts, notification logs and manual WhatsApp Click-to-Chat for drivers.
- [x] Add API, environment, local setup, and deployment documentation.
- [x] Verify clean type generation/typecheck and optimized production build.
- [x] Smoke-test booking creation, validation, idempotent retries, passenger lookup/phone protection, admin authentication/search/filters, driver assignment, and SQLite persistence across server restart.
- [x] Visually confirm that the local app renders in Chrome.
- [ ] Add production Supabase, Resend and hosting credentials; run provider delivery and deployed end-to-end checks.
- [ ] Confirm final vehicle rates, support contact values, driver WhatsApp contacts, and deployment domain with Airlane.
