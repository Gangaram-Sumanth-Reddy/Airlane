# Airlane Admin Portal delivery report

The staff portal and passenger website share booking references, passenger identities, fare snapshots, assignments and notification history. All 18 modules are implemented locally. The production build, browser workflows and database upgrade checks passed on 24 November 2026. Hosted deployment and live provider acceptance remain open.

## Modules and workflows

| Module | What staff can do |
| --- | --- |
| Dashboard | Choose a service-date range, open the bookings behind each metric, compare 7/30/90-day trends, inspect assignment coverage and browse recent bookings and top routes. Search opens permitted booking, passenger and driver records. |
| Bookings | Search, sort, filter and page through new, upcoming, confirmed, in-progress and closed rides. Inspect passenger contacts, itinerary, directions, fare breakdown, events and delivery history. Reschedule through the booking’s dispatch workflow. |
| Dispatch | Check availability, reserve a driver and vehicle, reassign or release them, change an itinerary, cancel a ride, start a trip and record completion. Earlier assignments and their contact snapshots stay in history. |
| Passengers | Inspect verified profiles, contacts, saved places, preferences, rides and feedback. Block or restore accounts with a recorded reason. Blocking revokes outstanding passenger sessions. |
| Drivers | Maintain contact and WhatsApp numbers, licences, shifts, availability and usual vehicle. Attach private documents and inspect trip history and performance. |
| Staff & Permissions | Provision named accounts, assign one of six roles, inspect module access and staff activity, reset passwords, disable accounts and revoke prior sessions. |
| Vehicles | Maintain categories, registrations, insurance and permit expiry. Record maintenance and next-service dates, attach documents and inspect assignment history and utilization. |
| Routes & Locations | Maintain terminals, pickup and drop locations, meeting instructions, service cities and popular routes. Set distance, travel time and availability. |
| Pricing & Fare Management | Inspect current fares by vehicle or route, preview estimates with pickup time and waiting, and propose vehicle fares, route overrides, airport and night charges, waiting fees and promotional discounts. A second named staff member approves changes. Existing bookings retain their accepted quote. |
| Notifications | Inspect queued, accepted, delivered, skipped, failed and uncertain email outcomes. Inspect attempts and signed delivery receipts, retry eligible jobs and review manual driver messages from dispatch. |
| Email Templates | Preview and test branded messages, publish or deactivate versions and use supported passenger, ride and driver variables. Nine types cover welcome, confirmation, assignment, reassignment, release, cancellation, itinerary update, reminder and custom email. Multiple custom templates can be published and selected independently. |
| Support & Enquiries | Receive contact submissions, cancellation requests, complaints, and lost-and-found cases. Link bookings, assign ownership, add internal notes and preserve resolution history. |
| Reviews & Testimonials | Inspect ratings, stories and optional photos. Approve or reject using the review revision. The homepage shows up to six recent reviews with both consent and approval. Withdrawing approval also removes public photo access. |
| Reports & Analytics | Run eight reports covering bookings, revenue estimates, trips, cancellations, driver performance, vehicle utilization, passengers and routes. Download the selected date range in CSV or Excel. |
| Content Management | Publish or withdraw passenger-facing homepage and About copy, services, FAQs, terms, privacy text and the site banner. Edit page titles and search descriptions for the supported pages. |
| Audit Logs | Search recorded staff actions by actor, action or target. Review timestamped changes to rides, assignments, access, fares, content and exports. |
| System Settings | Maintain company and support details, the support WhatsApp number, email reply address, reservation duration, included tax percentage and staff activity time zone. |
| Integrations | Inspect the database connection, Supabase Phone Auth configuration, Resend configuration and receipts, scheduler activity, WhatsApp links, Google Maps directions and the Google Sheets export option. |

The desktop sidebar uses regular-weight, single-line module names and shows the Airlane mark when collapsed. All staff can see the 18 destinations in nine groups. A lock marks modules that require additional permissions. The module list scrolls independently between the brand and the signed-in account, including in the mobile drawer.

## Data, APIs and integration decisions

- The three November 24 migrations extend the existing five migrations. They add route and fare rules, trip start, fare and tax snapshots, passenger account status, review moderation, content revisions, private resource documents, fleet expiry and maintenance records, support notes and email reply-address snapshots. The schema has 26 public tables. The application also repairs an earlier local SQLite testimonial table that lacks its photo column.
- Assignments, booking revisions, passenger-facing driver details, assignment history and associated notification events change in a transaction. Availability takes account of shifts, licence and fleet expiry, vehicle status and overlapping reservations. The passenger can view the updated assignment or trip status on another signed-in device.
- Production passenger checkout uses verified mobile OTP and a completed profile. Older guest rides can be claimed with their reference and matching verified mobile number. Staff access continues to use signed sessions, role checks and named accounts for operational changes.
- Each booking stores its accepted estimate in INR. Route and vehicle fare rules are evaluated on the server. Night pricing uses 22:00 to 06:00 Bengaluru time. Prebooked waiting is charged in 15-minute increments. Revenue reports total the accepted estimates of completed rides. Airlane does not record settlement or collect payments in this workflow.
- Resend jobs retain the recipient, rendered message, version and reply address. Submission retries have idempotency keys. Signed receipts establish delivery outcomes. The scheduled worker also finds eligible trip reminders and excludes outdated or cancelled slots. Provider secrets stay in the server environment.
- Dispatch opens the official WhatsApp conversation with a prefilled message. A staff member checks the recipient and sends the message. Opening a chat does not establish delivery. Maps opens driving directions using the booking itinerary. Staff maintain route estimates. Driver GPS tracking and live traffic estimates are outside the available data.
- Reviews and website content use the operational database. Driver and vehicle documents require the corresponding staff permission and download as attachments. CSV and XLSX exports require report access and record an audit event. Google Sheets users can import the CSV. The application does not maintain another booking database in Sheets.

The [API reference](API.md) covers authorization, booking and passenger commands, configuration and publication, private document transfers, report downloads, the worker and provider callbacks.

## Verification

| Check | Result |
| --- | --- |
| Static checks and optimized production build | Type checking and the Next.js production build passed. |
| Production-build workflow suite | 24 tests passed, including the parent test, with zero failures or skips. Covered all 18 staff screens, navigation for the Operations and Super Admin roles, role restrictions, module sub-navigation, page queries and linked actions. |
| Passenger website and mobile | Browser completed verified mobile sign-in, profile creation, checkout and booking confirmation against isolated providers. Tests checked older booking recovery, account ownership, duplicate requests and cancellation support. |
| Dispatch and fares | Verified competing assignments, reassignment, release, trip start and completion, passenger-facing changes, history, fleet eligibility, fare approvals, stale estimates and preserved booked fares. |
| Public content and communications | Verified moderation, image publication and withdrawal, CMS and SEO output, template preview, custom sends, reminders, retries, signed receipts and driver WhatsApp link generation. |
| Reporting and responsive layout | Reconciled a 1,005-booking fixture, read the generated XLSX worksheet and checked CSV exports. Checked dashboard and navigation at eight desktop, tablet, portrait and landscape viewport sizes, including 320 × 480 and 568 × 320. |
| PostgreSQL | Applied all eight migrations to an isolated database. Preserved a booking inserted before the operations migrations, confirmed row-level security on all 26 public tables and verified anonymous document access denial. Exercised route pricing, assignment, trip transitions, reporting and reminders against PostgreSQL. |
| Existing local workspace | Staff portal, passenger homepage and public booking configuration each returned HTTP 200 after the legacy database repair. |

## Required before launch

1. Back up the target database, apply only pending migrations in filename order, configure the verified PostgreSQL connection and exercise restoration in staging.
2. Configure the production HTTPS origin, staff signing secret and named accounts. Enable Supabase Phone Auth with the production SMS sender and verify a code on a real handset. The final staff SSO or MFA policy remains an operator decision.
3. Verify the Resend sender domain, set the API and webhook secrets, register the signed callback, configure test recipients and enable the five-minute worker. Confirm a real message arrives in an approved inbox and its receipt appears in the portal.
4. Enter approved company contacts, fares, terminals, routes, drivers, shifts and fleet records. Review public content and publication consent. Complete a staging booking through assignment, replacement and cancellation with staff checking the actual WhatsApp recipient and passenger-facing updates.

The [deployment guide](DEPLOYMENT.md) lists the environment settings and release sequence. Local verification used controlled SMS and email providers. No production database changes or live passenger or driver messages were performed.
