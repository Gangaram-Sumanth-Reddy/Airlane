# Airlane Admin Portal delivery

The sidebar contains 18 modules. The 15 routes below extend the existing Dashboard, Bookings and Dispatch. Start at [the local portal](http://localhost:3001/admin). The modules a signed-in staff member can use depend on their permissions.

## What staff can do

| Module | Existing route extended | Connected workflow |
| --- | --- | --- |
| Passengers | `/admin/passengers` | Create and edit a profile, search by contact or reference, review bookings and account activity, and block or restore access. Blocking ends existing passenger sessions. |
| Drivers | `/admin/drivers` | Manage contacts, licence, shifts, availability and the usual vehicle. Review private documents, assignments, trip outcomes and expiring documents. |
| Staff & Permissions | `/admin/staff` | Create an account or generate a single-use invitation. Manage department, status, role and module permissions. Permission changes take effect for signed-in staff. |
| Vehicles | `/admin/vehicles` | Manage registrations, vehicle specifications, availability, insurance and permits. Review assignments and record maintenance with cost, next service date and supporting evidence. |
| Routes & Locations | `/admin/airports` | Manage terminals, service areas, named locations and reusable transfer routes. Active routes supply booking suggestions, distances and route pricing. |
| Pricing & Fare Management | `/admin/pricing` | Propose and approve fare versions, schedule effective periods and configure route, vehicle, distance, waiting, night, additional-stop and promotional pricing. Bookings retain their accepted fare breakdown. |
| Notifications | `/admin/notifications` | Inspect the outbound queue, attempts, signed provider receipts and eligible retries. Follow the original booking or template, and see recorded WhatsApp link openings. |
| Email Templates | `/admin/templates` | Edit and preview versioned messages, render booking variables, send an allowlisted test and activate a template. Support replies use a separate template. |
| Support & Enquiries | `/admin/support` | Create, prioritize and assign cases. Review conversations, add private notes and attachments, queue a passenger reply and record a resolution. |
| Reviews & Testimonials | `/admin/reviews` | Moderate passenger reviews, select featured testimonials and set their display order. The public homepage reads approved reviews with publication consent. |
| Reports & Analytics | `/admin/reports` | Filter eight reports covering bookings, fare estimates, trips, cancellations, drivers, vehicles, passengers and routes. Export the filtered results to CSV or Excel. |
| Content Management | `/admin/content` | Edit public copy, arrange sections and FAQs, preview drafts, publish or unpublish, and inspect version history. Banners support schedules. Images, action links and search metadata feed the public pages. |
| Audit Logs | `/admin/audit` | Inspect administrative events, filter by account, date, module, action, record or severity and export matching events with the appropriate permission. New audited changes can include sanitized before-and-after values. |
| System Settings | `/admin/settings` | Manage company details, support contacts, booking cutoffs, reservation duration, email preferences, tax, display time zone, page size and default dashboard range. |
| Integrations | `/admin/integrations` | Inspect storage, passenger authentication, email, receipts, the notification worker, WhatsApp and Maps. Run supported service checks and review the recorded result and time. |

## Routes and components

The 15 admin URLs use the existing `/admin/[module]` page. Selected records, sections, filters and pagination have shareable URLs. The new `/staff-invitation` page lets an invited staff member set a password and redeem their link.

The shared module screen uses the portal toolbar, breadcrumbs, responsive tables, a Quick overview toggle, an advanced-filter drawer and a record-detail drawer. The permission matrix, structured-content editor and document controls serve their respective modules. Directory queries and form definitions centralize filtering, pagination and validation. Existing booking and dispatch records remain the targets for trip detail links.

## API changes

| Endpoint | Change |
| --- | --- |
| `GET /api/operations/[module]` | Reads authorized records, related history, filtered pages and metrics. |
| `POST /api/operations/[module]` | Handles validated record changes, invitation creation, permission changes, fare approvals, case conversations, content publication and integration checks. |
| `GET / POST / PATCH /api/operations/[module]/documents` | Authorized downloads, previews, uploads, replacement and document review. Support attachments inherit the case's access restrictions. |
| `POST /api/admin/invitation` | Redeems a single-use, time-limited invitation and sets the account password. |
| `GET /api/operations/audit/export` | Generates CSV from the authorized, filtered audit records. |
| `GET /api/operations/reports/export` | Generates filtered CSV and XLSX reports with their period and generation information. |
| `POST /api/operations/dispatch/whatsapp` | Records a staff member opening a driver message for a transfer. |

Booking exports, booking changes, dispatch actions and document access also check the acting staff member’s permissions.

## Database changes

These seven ordered migrations build on the existing schema. Local verification used SQLite. PostgreSQL migration files for Supabase are in `supabase/migrations/`.

| Migration | Purpose |
| --- | --- |
| `202611240004_admin_workflows.sql` | Directory fields, verified passenger identity, document review, content versions, permissions and audit data. |
| `202611240005_directory_records.sql` | Location and service-area records, invitation tokens and support-note visibility. |
| `202611240006_pricing_content.sql` | Coupon redemptions and structured content presentation for live pages and versions. |
| `202611240007_case_attachments.sql` | Private case attachments. |
| `202611240008_directory_history.sql` | Licence details and directory registration dates. |
| `202611240009_service_checks.sql` | Timestamped integration check results. |
| `202611240010_maintenance_documents.sql` | Maintenance types and links to private evidence. |

## Verification

The production build passed. The platform suite reported **29 passed, 0 failed and 0 skipped**. Browser checks confirmed 18 distinct sidebar destinations and opened all 15 extended modules at widths of 1440, 768 and 390 pixels without horizontal page overflow. A separate check on the running localhost portal opened the driver KPI cards, an integration detail page and a preview of an unsaved content section.

The local production build compiles the application and checks TypeScript. The platform suite runs against a separate database, with test providers for authentication and email. Browser checks open each of the 15 module screens at desktop, tablet and phone widths. The suite also exercises search, drawers, registration and access changes, invitation replay, assignment conflicts, booking and fare consistency, coupon reuse, export permissions, template rendering, support attachments, publication consent and document replacement.

## External configuration and operating limits

- **Database and login.** Local development uses SQLite. For a release, apply the migrations to a staging Supabase database, configure the server database connection and passenger phone authentication, then verify sign-in, document access and role restrictions with staging accounts.
- **Email.** Configure a verified Resend sender, API key, signed webhook and scheduled notification worker. Run an allowlisted end-to-end message through staging and verify its receipt. Local tests used provider fixtures.
- **Staff and fares.** A Super Admin manages the six existing roles and shares staff invitation links. Invitations expire after 48 hours. A separate authorized person approves fare proposals. Final staff assignments, tax rates and business cancellation rules require Airlane’s decisions.
- **Reporting.** Revenue reports use recorded fares on completed trips. Collected revenue, refunds and settlement reconciliation require payment records. Historical registration dates and audit snapshots can only be shown when the source data contains them.
- **WhatsApp, Maps and Sheets.** Staff send WhatsApp messages manually. The portal records the link opening. Maps opens driving directions, and stored route distances drive estimates. The optional Google Sheets connector is absent. CSV and Excel exports are available.
- **Media and display.** Public content images use a supplied URL and description. Driver profile photos and operational documents use private storage. The Airlane logo is an application asset. The booking currency is INR and ride schedules use Bengaluru time.

Use `DEPLOYMENT.md` and `.env.example` for environment settings and worker setup. Production deployment, live provider delivery and production database migrations remain pending.
