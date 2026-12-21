# Airlane application API

The API uses JSON for operational commands. Testimonial uploads accept form data. Photos, private attachments and report exports return files. Browser writes validate the request origin. Operational mutations require the staff session and module permission. Invalid input returns 400, missing access returns 401 or 403, and stale revisions or unavailable resources return 409.

## Passenger and public endpoints

| Endpoint | Behavior |
| --- | --- |
| GET /api/config | Current fares and rules, vehicle categories, active terminals and routes, meeting points, company contacts, published copy and approved reviews |
| POST /api/passenger/request | Request an SMS code for an Indian mobile in international format |
| POST /api/passenger/verify | Verify the phone and code and establish a seven-day HTTP-only passenger session |
| GET /api/passenger/account | Read session state, provider availability and profile |
| POST /api/passenger/profile | Save name, email, optional locations and preferences with the current revision |
| GET /api/passenger/history | Paginated account-owned bookings, optional status filter and grouped counts |
| POST /api/passenger/claim | Link one legacy guest reference after verified mobile ownership |
| POST /api/passenger/cancellation-request | Open or retrieve a support request for a passenger-owned open ride |
| POST /api/passenger/logout | Revoke the current server-side session |
| POST /api/passenger/enquiry | Create a support case and return its reference |
| POST /api/bookings | Create an idempotent booking and confirmation event in one transaction. The server applies the published fare and authenticated contact snapshot |
| POST /api/bookings/{id} | Look up an owned ride using the session. A guest record requires its original mobile |
| DELETE /api/bookings/{id} | Hide a completed or cancelled ride in passenger history |
| POST /api/testimonials | Submit a testimonial, publication consent and optional image for moderation |
| GET /api/testimonials/{id}/photo | Read a published testimonial image. Unapproved photos are unavailable |

Supply the displayed fare as `expectedFare` to detect a changed estimate. Include `waitingBlocks` for prebooked 15-minute waiting intervals. Send the existing booking fields with a UUID `idempotencyKey`. Retrying the same key for the same owner returns the original result. The response contains `booking` and `duplicate`. Guest contact details are required in local guest mode.

## Staff operations

| Endpoint | Behavior |
| --- | --- |
| GET, POST, DELETE /api/admin/session | Read, establish or clear the signed staff session. Named login accepts email and password. Initial setup accepts the environment password |
| GET /api/admin/bookings | Staff booking search, filters and pagination. The response includes the matching total |
| PATCH /api/admin/bookings/{id} | Compatibility adapter for roster-backed booking changes. Accepts optional revision and change reason. Destructive changes and replacements require a reason |
| GET /api/operations/{module} | List, search, paginate and inspect authorized records using a record ID. Reports accept a service-date range |
| POST /api/operations/{module} | Submit the module action. Directory edits include record ID and expected revision. Outdated updates fail without changing the record |
| GET /api/operations/reports/export | Authorized, audited report download. Supply `kind`, `from`, `to` and `format=csv` or `xlsx`. The export limit is 50,000 grouped rows |
| POST /api/operations/{drivers,vehicles}/documents | Attach a base64 PDF, JPEG or PNG, up to 2 MiB, to the specified driver or vehicle |
| GET /api/operations/{drivers,vehicles}/documents?id={id} | Download a private attachment with module permission |
| GET or POST /api/jobs/notifications | Claim and process due email jobs with the scheduler bearer secret |
| POST /api/resend/events | Receive signed provider receipts |

Dispatch commands accept the booking reference, expected revision, action and reason. Assignment additionally takes driver and vehicle IDs. Available actions cover assignment and reassignment, release, booking cancellation, trip start, completion and itinerary updates. Assignment snapshots retain their own contacts and vehicle registration. The booking record carries the current passenger-facing details.

Additional module commands cover account blocking, case notes, vehicle service records, route changes, review moderation, page publication and bookable fare rules. Custom email sends reference a published template and a specific booking. The Integrations view exposes configuration state and evidence of delivery and worker execution.

The admin template interface uses an allowlist of variables and test recipients. Version zero is the built-in template. The outbox and staff views distinguish queued, accepted, delivered, failed and uncertain messages. Operational roles and module privileges are defined in `lib/platform/modules.ts`. Support case access is limited to unassigned intake and the staff member’s own cases.
