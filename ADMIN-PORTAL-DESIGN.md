# Airlane operations portal · Phase 1

This is the original phased specification. The [implementation report](ADMIN-PORTAL-DELIVERY.md) records the delivered workflows and current release status.

## Product boundary

The workspace begins at `/admin`. A staff member signs in, reviews a Bengaluru service day, opens a filtered queue and inspects one booking. The passenger application's booking ID is the link between every screen. The pilot uses the existing signed staff session and operational store. The existing editing console remains at `/admin/console` for continuity.

The 27-page application audit is the baseline. Its sections 3–8 identify guest booking creation, a stored INR estimate, four booking states, a free-text assignment and provider attempt logs. Sections 9–10 identify blank passenger contacts, device-local history, the old 1,000-row search ceiling and missing actor history. Phase 1 adds staff read views. Named permissions, a driver roster, resource reservation and verified passenger identity have separate release gates.

## Navigation and ownership

| Group | Module | Work and relationship | Delivery |
| --- | --- | --- | --- |
| Operations | Dashboard | Inspect the service day and open a matching booking queue | 1 |
| Operations | Booking Management | Search journeys, read passenger and fare snapshots, inspect booking and delivery history | 1 |
| Operations | Dispatch & Driver Assignment | Choose available resources and commit or release an assignment against a booking | 2 |
| Directories | Passenger Management | Resolve a verified account, profile, saved places and bookings | 3 |
| Directories | Driver Management | Maintain contact, WhatsApp number, licence, activity, notes, shift availability and trip history | 2 |
| Directories | Vehicles & Fleet | Manage registrations, categories, driver associations, availability and schedules | 2 |
| Directories | Airports & Locations | Maintain terminals, meeting points and service areas used by journeys | 5 |
| Commercial | Pricing & Fares | Publish approved rates and retain the quote attached to each booking | 5 |
| Communications | Notifications | Track one event, its recipient, attempts, outcome and retry eligibility | 4 |
| Communications | Email Templates | Version subjects and content, insert approved variables, preview, test and activate | 4 |
| Service | Support & Enquiries | Link enquiries, cancellation requests and internal ownership to bookings | 5 |
| Insights | Reports & Analytics | Aggregate operational events and reconcile counts to source queues | 5 |
| Administration | Staff & Permissions | Manage named staff, roles, scope and revocation | 5 |
| Administration | Audit Logs | Trace actor, timestamp, target, reason and result | 5 |
| Administration | System Settings | Maintain service configuration, approvals and environment boundaries | 5 |

The sidebar exposes working destinations first. Planned destinations are grouped in a disclosure with their delivery phase. Booking details inherit Booking Management as their active navigation item. On phones the navigation opens from the header and returns focus on dismissal.

## Shared design system

| Element | Contract |
| --- | --- |
| Layout | Compact sidebar, top breadcrumb and a shared content column. Desktop prioritizes scanning across rows. On small screens, panels stack, navigation becomes a drawer and wide tables scroll inside their container. |
| Typography | Use the site's sans-serif system stack. Page titles 28–34 px, panel titles 16–18 px, body 14 px, labels 12–13 px. References, counts, fares and times use tabular numerals. |
| Colour | White surfaces on a cool neutral background. Ink and indigo anchor navigation and primary actions. Orange identifies airport pickups and a warm amber indicates work needing attention. Use a label alongside each status colour. |
| Rhythm | Base spacing 4 px, with 8, 12, 16, 24 and 32 px steps. Cards use a single subtle border, modest radius and restrained elevation. Group related fields in a panel. |
| Components | Workspace shell, page heading, metric link, panel, status badge, filter bar, queue tabs, data table, pagination, definition list, timeline, scope/error state, mobile navigation dialog and session controls. |
| Interaction | Anchors for navigation and drill-downs, labelled native controls for filters, visible keyboard focus, logical reading order, named chart values, reduced-motion support. Apply filters together and reset pagination. Retain criteria in links/history. |
| States | Initial navigation has a loading state. An empty service day shows zeros and a schedule message. No matches offers a clear-filters action. Errors offer a retry. Missing contact, unknown history, skipped delivery and an expired session are distinct. Successful filtering displays the result count. |

## Interaction patterns

A list row opens a permalink so another signed-in operator can inspect the same booking. Use a side panel for short contextual lookups and a full page for a multi-section record. A phone panel occupies the available width. Dialogs receive focus on open, contain keyboard focus, support Escape and return focus to their trigger. A future assignment confirmation must show the reference, passenger, pickup time, proposed driver and vehicle, any conflicts and the exact primary action. A failed save retains the selection for correction. A successful save displays the new booking version and the next communication action. Cancellation and reassignment require a reason and an explicit confirmation.

## Screen contracts

**Dashboard.** Start with today's date in Asia/Kolkata. Show total bookings scheduled that date, active rides needing assignment, active rides with assignment details and completed rides. A seven-day chart shows active pickups and drops by travel date. A coverage panel explains the selected day's assigned and outstanding counts. Metric links use the same date and queue rules as the booking list. The daily schedule opens the full booking record. A different day can be selected to plan ahead or inspect a past schedule.

**Booking Management.** Use one searchable, server-paginated list. Search reference, passenger name, mobile or email. Combine travel date, booking status, trip type and category with a work queue. Support travel time ascending or descending and creation time newest or oldest, with a deterministic ID tie-break. Display reference and creation date, name/mobile/email, pickup and drop, direction, service date/time, category, quoted INR fare, lifecycle status and assignment state. Preserve filters on return from detail. All, Upcoming, Unassigned, Assigned, Completed and Cancelled are real views of the same records.

**Booking detail.** A shareable staff URL opens the stored booking, independent of a passenger device. Group itinerary, contact, estimated fare, current driver/vehicle snapshot, booking history and communications. Creation time is known. The current status has no change timestamp in the existing schema. Partial driver information must remain distinguishable from a complete assignment. Show actual provider attempts and the difference between provider acceptance and confirmed delivery. There is no historically accurate way to reconstruct earlier assignments from the current snapshot.

**State definitions.** Open = Confirmed or Assigned. An open ride with driver name, phone and registration has assignment details. An open ride missing any one of those fields needs assignment, even if the lifecycle status says Assigned. Upcoming compares the scheduled service date and time against the current minute in Bengaluru. A closed ride may still carry its last driver details. Monetary values are the original booked estimate. Counts use travel date unless specifically labelled as creation date.

## Connected workflows for later phases

**2 · Dispatch.** Enter from a booking, compare available and unavailable drivers, active/upcoming work and associated vehicles for the service window. Review booking, driver, vehicle and overlaps before confirming. Verify staff identity and permission, expected booking version, driver and vehicle availability on the server. In one transaction reserve both resources, append the assignment/event and release any superseded reservation. A conflict returns the refreshed schedule for reselection. Reassignment and cancellation require a reason and retain previous driver, vehicle, assigning staff, start/end and event timestamps. Release capacity, preserve the old assignment and prepare cancellation instructions for the previous driver. Drivers have no login or separate application. Named staff and write-level audit are prerequisites for enabling this new command, even though the full permissions UI comes later.

**3 · Passenger integration.** Verify mobile OTP on the server with expiry and attempt limits. Successful verification creates one account on first use or signs into its existing account. Collect name, verified mobile and email in the profile. Bind saved locations and preferences to that account. Populate booking contacts from it, require verified mobile and collect the notification email before confirmation. Persist the authenticated passenger ID and a booking-time contact snapshot. An authorized passenger sees server-backed history and current driver details across devices. Scope every read to the authenticated ID. Migrate legacy bookings only with verified ownership and an explicit recovery workflow. Device storage may cache account data but cannot establish identity.

**4 · Communication.** After assignment commits, prepare a wa.me link using the driver's WhatsApp number and a reviewed message with reference, schedule in IST, route, passenger contact and vehicle. Staff initiate and send it manually. Opening the link establishes neither delivery nor acceptance. On reassignment also prepare the previous driver's cancellation message. Use Resend for passenger confirmation, assignment, reassignment, assignment cancellation, booking cancellation and booking updates. Version branded templates separately from delivery. Allow-list passenger_name, booking_id, pickup_location, drop_location, travel_date, travel_time, driver_name, driver_phone, vehicle_number and vehicle_type. Escape rendered values, preview against clearly labelled test input, restrict test recipients, and retain template version and outcome per send. Queue once per event/recipient, record attempts, distinguish accepted/delivered/failed, and scope retries. The existing legacy driver_whatsapp log describes a message to the passenger. It provides no proof a driver was contacted.

**5 · Administration.** Enable reference data and pricing before dependent reports. Scope support cases, reporting, settings and audit views by named permissions. Super Admin manages grants, Operations and Booking staff coordinate trips, Fleet manages eligibility, Support handles scoped cases, and Finance owns rate changes with separate approval. Authorize the object and action server-side. Enforce RLS and keep the service role server-only.

## Data and release plan

1. **Phase 1 uses the present schema.** Read bookings and notification_attempts through the existing configured storage. Apply selection, counting and paging before returning rows. Preserve existing passenger APIs, quoted fares and editing contracts. The runtime can tolerate a local booking with no attempt table yet.
2. **Extend with migrations.** Add passengers, drivers, vehicles, booking_assignments, booking_events, staff_profiles, roles and scoped membership. Later add notification_templates, notification_outbox and audit_events. Extend existing notification_attempts with event/recipient/receipt references. Introduce nullable foreign keys before enforcing new-write constraints. Index passenger ownership, booking chronology, resource schedules and outbox eligibility.
3. **Roll out by environment.** Use separate development, staging and production identities, storage and messaging recipients. Exercise authenticated reads, old guest rows, large result sets, mobile navigation, terminal statuses, historical amounts and empty/error states. Compare PostgreSQL and SQLite results in staging. Exercise concurrent assignments and rollback before dispatch writes, verify OTP ownership before passenger migration, and approve actual test recipients before enabling communications.
