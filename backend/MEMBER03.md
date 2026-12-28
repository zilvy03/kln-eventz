# Member 03 — Venues, public events and shop

The Spring Boot application uses the existing MongoDB configuration. Run `mvn spring-boot:run` from backend with Java 21 and Maven. Vite proxies /api to port 18080 by default. The demo workspace and these records are separate. No demo users or browser snapshots are trusted.

The structure follows the MongoDB CRUD lesson (PDF pages 236–244). OperationsController handles HTTP, Contracts defines validated DTOs, OperationsService implements rules and OperationsStore uses Spring Data repositories. Campus is the MongoDB document.

## Team integration

* Member 01 should set servlet request attribute `actor` to `new OperationsController.Actor(userId, role, societyId, assignedVenueIds)` after JWT verification and active account checks. Use lowercase admin, society or officer. Only include venues assigned to a Venue Officer. Missing identity returns 401. An unauthorized role or assignment returns 403. Client headers cannot set this attribute.
* Call `OperationsService.syncSociety(id, new Contracts.Society(name, faculty, description, logo))` when verified or edited. Pass null to remove a profile and hide its listings. Only supply public fields.
* Member 02 should inject OperationsService. Call `submit(requestId, application)` on submission and after edits to a pending request. The same ID replaces the slot. Pass a Slot for events or Merchandise for shop requests, never both. Set wantsPublicPost from Step 5, with null post for private events. For merchandise set wantsPublicPost to true to enable listing after approval. Supply a registered venue ID even for external venues.
* Call `approve(requestId, reviewedApplication)` after the Director's authorized decision, before marking the approval successful. The reviewed DTO must match the pending application. A conflict means the workflow must not finalize. On withdrawal, rejection or approved cancellation call `release(requestId)`. Released IDs are terminal. These methods are internal Java calls, not browser routes. Coordinate retries with the workflow database, since writes across modules are not atomic.
* Member 04 can call DELETE /api/admin/publications/{id} to hide a post and block representative republication. Category values should use the team's shared keys. Payment and commission reports are separate from this demo checkout.

## HTTP endpoints

All paths below start with /api. IDs use letters, digits, hyphens or underscores. Dates and times are local campus values. A time range must start and end on the same day. Pending requests may compete. Confirmed slots cannot overlap, and adjacent slots are permitted.

| Method and path | Purpose |
| --- | --- |
| GET /venues | Venue map keyed by ID |
| PUT or DELETE /venues/{id} | Admin creates, replaces or removes a venue. Replace blockedDates to change closures |
| POST /venues/availability | Wizard sends a Slot and receives an available boolean |
| GET /venues/{id}/workspace | Assigned officer sees inventory, confirmed visits and reports |
| PUT /venues/{id}/inventory | Save seats, tables, projectors and other |
| POST /venues/{id}/reports/{requestId}/{BEFORE or AFTER} | Submit venue and equipment condition strings once per phase, in order |
| GET /public/home, /public/calendar, /public/events | Published events sorted by date and start. Optional inclusive from, to, category and societyId filters |
| GET /public/events/{id} | Published event and ticket details |
| GET /public/societies, /public/societies/{id} | Verified profile map or a single profile |
| GET /public/shop, /public/shop/{id} | Published merchandise with remaining stock |
| GET /society/listings | Representative's approved public drafts and listing states |
| PUT /society/listings/{id}?publish=true | Send a Post. False saves an unpublished draft. Editing cannot change consent, price or slot |
| POST /public/checkout | Demo order, no money transferred. Returns a UUID and server-calculated LKR total |
| GET /public/orders/{id} | Receipt status and cancellation flag without buyer details |
| GET /society/orders | Representative's society orders |
| PATCH /society/orders/{id}/pickup?collected=false | Mark merchandise ready. Repeat with true when collected |

Example venue PUT body

```json
{"name":"Main Hall","kind":"UNIVERSITY","location":"Campus","capacity":200,"facilities":["Projector"],"rules":"","managed":true,"blockedDates":[{"date":"2030-01-12","reason":"MAINTENANCE","note":"Repairs"}]}
```

Example availability body

```json
{"venueId":"hall","date":"2030-01-10","start":"09:00","end":"11:00"}
```

Example checkout body

```json
{"listingId":"show","tierIndex":0,"audience":"campus","quantity":2,"buyerEmail":"student@example.org"}
```

Omit tierIndex for merchandise. Ticket tiers use zero-based indexes. Printed-only tickets are informational. Outside buyers require allowOutside. Audience is self-declared in this demo. Ticket capacity uses the venue capacity if set. The frontend needs to flatten nested post, slot and tickets fields into PublicEvent and convert ID-keyed maps to arrays. Use image paths or URLs for posters.

## Testing and limits

Run `mvn test` for the isolated service and MockMvc checks. Set KLN_TEST_PORT to the port of a disposable loopback MongoDB server before running the same command for the database suite. It creates and drops unique kln_test databases.

The campus_operations collection uses one versioned document for this coursework prototype. A concurrent update returns 409. Refresh before retrying. This works on standalone MongoDB but unrelated writes can conflict and the entire dataset must fit in one MongoDB document (16 MiB). Split the data into separate collections with transactional booking and stock checks before scaling. Public checkout is for demonstration only. No JWT implementation, frontend migration or full four-member test is included here.
