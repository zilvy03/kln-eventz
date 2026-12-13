# Kelaniya Events

University of Kelaniya event discovery, venue booking and sequential event-permission approval platform — a complete, responsive **frontend prototype** (React + TypeScript + Vite + Tailwind CSS v4) with browser-local demo storage and an optional MongoDB-backed demo mode.

> Brand name is temporary. No university logo was supplied, so a neutral "KE" mark and initials-based society logo placeholders are used. All contact details are placeholders.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # type-check + production build -> dist/
npm run preview
```

Requires Node 20+.

## Demo accounts / role switcher

Development only (`VITE_ENABLE_DEV_TOOLS=true`, see `.env.example`): a floating **Dev roles** button switches between every role and can reset demo data. The login page also lists the demo accounts. Seed accounts start with the password `demo`. Signed-in users can change their demo password in Account settings.

| Role | Account |
|---|---|
| Society representative (Future Marketers) | `president@demo.kln`, `secretary@demo.kln`, `treasurer@demo.kln` |
| Assistant Student Advisors (two per faculty) | `asa@demo.kln` and `asa3-2@demo.kln` for Commerce & Management. Other faculty indices use `asa0-1@demo.kln`, `asa0-2@demo.kln`, etc. |
| Senior Student Advisor (one per faculty) | `ssa@demo.kln` for Commerce & Management, `ssa0@demo.kln` etc. for the other faculties. |
| Faculty Dean (per faculty) | `dean0@demo.kln` … `dean5@demo.kln` (`dean3` = Commerce & Management) |
| Arts Council / Sports / Venue officer | `arts@demo.kln`, `sports@demo.kln`, `venue@demo.kln` (Dharmaloka), `venue1@demo.kln` (Lecture Theatre), `venue2@demo.kln` (Open-Air Space) |
| Director | `director@demo.kln` |
| Administrator | `admin@demo.kln` |

### Walk the whole workflow

1. Admin → *Society Management* → *Register society*. Complete the society and representative details.
2. Open `/activate` to activate a representative using the demo email details. Sign in as that representative.
3. Society → *Create Event Request* (6 steps; choose a date at least 14 days away) → attach a sample signed Senior Treasurer letter → submit.
4. Sign in as each assigned officer in order (Assistant Advisor → Senior Advisor → Dean → [Arts/Sports if the category matches] → Venue Officer) and *Recommend*. Try *Request corrections* and *Reject* too.
5. Director → *Final approve* (runs the final venue-availability check and confirms the reservation).
6. Admin → *System Settings* → *Demo email outbox* shows the approval email. Society → *Approved & published* → *Publish*. Public listings appear on Events or Shop.
7. For paid listings, set fictional payout references in Society Profile and Admin System Settings before publication. Guest checkout shows the split using the commission rate recorded at publication. Ticketed events can offer electronic tickets, printed tickets, or both. Printed tickets are sold directly by the society and incur no platform commission. For merchandise, enter a demo buyer email at checkout and mark the order ready from *Approved & published* to generate the pickup email.
8. Venue officers can open *Venue Inventory* to record separate before- and after-event reports for their venue.

## Main routes

- **Public:** `/`, `/events`, `/events/:id`, `/calendar`, `/societies`, `/societies/:id`, `/about`
- **Auth:** `/login`, `/forgot-password`, `/reset-password`, `/activate`, `/unauthorized`, `/session-expired`
- **Society:** `/dashboard/society` (+ `/requests`, `/requests/new`, `/requests/:id/edit`, `/requests/:id/tracking`, `/tracking`, `/venues`, `/published`, `/notifications`, `/profile`, `/representatives`, `/settings`)
- **Officer:** `/dashboard/officer` (+ `/pending`, `/reviewed`, `/history`, `/requests/:id`, `/notifications`, `/profile`)
- **Director:** `/dashboard/director` (+ `/queue`, `/requests`, `/requests/:id`, `/approved`, `/rejected`, `/reports`, `/notifications`, `/settings`)
- **Admin:** `/dashboard/admin` (+ `/societies`, `/societies/new`, `/representatives`, `/users`, `/officers`, `/workflow`, `/venues`, `/events`, `/categories`, `/notifications`, `/reports`, `/audit`, `/settings`)

## Design system

Tokens live in `src/styles/index.css` (`@theme`): background `#F6F5F1`, secondary `#E7E5DF`, ink `#202020`, secondary text `#6B6B65`, maroon `#711C32`, gold `#B69A60`, border `#DAD8D2`, success/warning/error. Fonts (self-hosted via Fontsource): Space Grotesk (display), Inter (UI), Playfair Display (accents), Noto Sans Sinhala. Fluid type uses `clamp()`. Maroon/gold are accents only; the posters supply the colour. Lucide icons. Motion (`motion/react`) respects `prefers-reduced-motion` (`MotionConfig reducedMotion="user"` plus CSS). Posters are always rendered at their natural aspect ratio (never cropped or recoloured).

Statuses are shown with label + icon + colour (never colour alone). Approval status, venue-reservation status and publication status are separate fields.

## Architecture

```
src/
  assets/events/      the 8 supplied posters (unaltered)
  components/         common (ui, misc, Icon), layout, events, calendar, approvals, dashboard
  pages/              public, auth, society, officer, director, admin
  services/           store.ts (shared persisted mock state), api.ts (mock REST layer), config.ts
  utils/              workflow.ts (pure approval engine), date.ts (Asia/Colombo), selectors.ts
  data/               seed.ts, constants.ts
  hooks/ types/ styles/
```

The workflow engine (`utils/workflow.ts` plus `services/api.ts → requests.submit/decide`) is strictly sequential. It snapshots the workflow template on submission (later template edits never alter submitted applications), enforces officer assignment, requires comments for rejection/corrections, blocks Director approval while any mandatory stage is outstanding, and restarts earlier approvals when a resubmission changes material details (date, time, venue, size, budget, ticketing, sound).

## Mock data limitations — read before relying on anything

- **Mock authentication is not security.** The session is just a user id in `localStorage`; seed users start with the password `demo`. Route guards and button states are UX only — every rule in `services/api.ts` must be re-enforced by the backend.
- Browser-only mode stores its snapshot and session in `localStorage` (`kln-demo-db`, `kln-demo-session`). Use *Reset demo data* to reset the current mode, including the active workspace in MongoDB mode. Use fictional passwords, emails, account references and documents.
- Uploaded approval letters and supporting documents are kept in browser storage. Small sample files work best within the browser storage quota. Posters are downscaled to ≤1000 px.
- Email messages appear in Admin → System Settings → Demo email outbox. Payments and payouts are simulated.
- The posters are **demonstration content**. Only dates/times/prices printed on a poster are used. Events with no printed date show "Date to be confirmed". Two poster dates have no printed year (Annual Talent Show 5 Oct, ViDE musical 25 Nov) and are assumed 2026 for demo purposes, flagged on the event page. "Happening today" is computed from the real Asia/Colombo date, never from poster text.
- Sinhala titles: only the MedKel subtitle that is clearly legible on its poster is transcribed; verify others with the organisers.

## Run with MongoDB

Start a MongoDB server. The backend defaults to `mongodb://127.0.0.1:27017/kelaniya_events_demo`. To use another database or server, set `MONGODB_URI` in the backend terminal. Keep the connection string outside frontend environment files.

Open two terminals in the project directory:

```powershell
# Terminal 1 · Java 21 and Maven
mvn -f backend/pom.xml spring-boot:run
```

```powershell
# Terminal 2 · React frontend
npm run dev:mongo
```

Open http://localhost:3000. The Vite server proxies the demo API to Spring Boot on loopback port 18080. Set `BACKEND_PORT` in both terminals if you need a different port. On the first MongoDB launch, the app imports the browser's current demo state if it exists. Otherwise it starts with the seed data. Later launches read the saved MongoDB workspace. For the original browser-only demo, run `npm run dev`.

| Storage | What it holds in this demo |
|---|---|
| MongoDB when using `dev:mongo` | Society and staff records, demo accounts, event and merchandise requests, uploaded attachments, approval stages, venues and inspections, public posts, orders, commission settings, notifications, and the demo email outbox. Spring Boot saves these as a versioned workspace snapshot in `demo_workspaces`. |
| Browser storage | The browser's demo session and workspace key. The standard dev mode also keeps its own browser-local demo snapshot. |
| MySQL | Unused. MongoDB is the only database dependency. |

This local persistence service supports fictional data and a maximum workspace snapshot of 12 MB. The demo role switcher, workflow enforcement, payment calculation and email preview still run as demo behavior. A production backend needs server-side authentication, role authorization, scoped endpoints and real payment and email integrations.

## Remaining university policy confirmations

1. **The official Event Permission Form PDF was not in `ref.zip`.** The 6-step form follows the structure suggested in the brief; every label, mandatory field, declaration and conditional requirement must be checked against the official form (the UI says so).
2. Exact intermediate approval order, which authorities are conditional (Arts Council, Sports and Venue Officer rules here are proposals), and faculty-specific routing.
3. Minimum lead time between submission and event (14 days is a placeholder).
4. When a venue is reserved (prototype: pending hold on submission, confirmed after Director approval and an availability re-check).
5. Verified venue capacities, facilities and booking rules (shown as "to be verified").
6. Official branding/logo, contact details, privacy policy, terms and accessibility statement.
7. Required supporting documents list and retention policy.
