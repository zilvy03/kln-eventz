# Kelaniya Events

University of Kelaniya event discovery, venue booking and sequential event-permission approval platform — a complete, responsive **frontend prototype** (React + TypeScript + Vite + Tailwind CSS v4) running on a shared **mock backend**.

> Brand name is temporary. No university logo was supplied, so a neutral "KE" mark and initials-based society logo placeholders are used. All contact details are placeholders.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build -> dist/
npm run preview
```

Requires Node 20+.

## Demo accounts / role switcher

Development only (`VITE_ENABLE_DEV_TOOLS=true`, see `.env.example`): a floating **Dev roles** button switches between every role and can reset demo data. The login page also lists the demo accounts. All demo passwords are `demo`.

| Role | Account |
|---|---|
| Society representative (Future Marketers) | `president@demo.kln`, `secretary@demo.kln`, `treasurer@demo.kln` |
| Senior Treasurer | `treasurer.officer@demo.kln` |
| Assistant Student Advisor | `asa@demo.kln` |
| Senior Student Advisor | `ssa@demo.kln` |
| Faculty Dean (per faculty) | `dean0@demo.kln` … `dean5@demo.kln` (`dean3` = Commerce & Management) |
| Arts Council / Sports / Venue officer | `arts@demo.kln`, `sports@demo.kln`, `venue@demo.kln` |
| Director | `director@demo.kln` |
| Administrator | `admin@demo.kln` |

### Walk the whole workflow

1. `/register-society` → submit a society (pending page).
2. Admin → *Society Management* → approve. Open `/activate` and activate a representative (stands in for the emailed link). Sign in as them.
3. Society → *Create Event Request* (6 steps; choose a date at least 14 days away) → submit.
4. Sign in as each officer in order (Senior Treasurer → Assistant Advisor → Senior Advisor → Dean → [Arts/Sports if the category matches] → Venue Officer) and *Recommend*. Try *Request corrections* and *Reject* too.
5. Director → *Final approve* (runs the final venue-availability check and confirms the reservation).
6. Admin → *Event Management* → *Publish*. The event appears on `/events`, `/calendar` and the society profile.

## Main routes

- **Public:** `/`, `/events`, `/events/:id`, `/calendar`, `/societies`, `/societies/:id`, `/about`
- **Auth:** `/login`, `/register-society`, `/register-society/pending`, `/forgot-password`, `/reset-password`, `/activate`, `/registration-rejected`, `/unauthorized`, `/session-expired`
- **Society:** `/dashboard/society` (+ `/requests`, `/requests/new`, `/requests/:id/edit`, `/requests/:id/tracking`, `/tracking`, `/venues`, `/published`, `/notifications`, `/profile`, `/representatives`, `/settings`)
- **Officer:** `/dashboard/officer` (+ `/pending`, `/reviewed`, `/history`, `/requests/:id`, `/notifications`, `/profile`)
- **Director:** `/dashboard/director` (+ `/queue`, `/requests`, `/requests/:id`, `/approved`, `/rejected`, `/reports`, `/notifications`, `/settings`)
- **Admin:** `/dashboard/admin` (+ `/societies`, `/representatives`, `/users`, `/officers`, `/workflow`, `/venues`, `/events`, `/categories`, `/notifications`, `/reports`, `/audit`, `/settings`)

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

- **Mock authentication is not security.** The session is just a user id in `localStorage`; the fixed password `demo` is accepted. Route guards and button states are UX only — every rule in `services/api.ts` must be re-enforced by the backend.
- State is stored in `localStorage` (`kln-demo-db`, `kln-demo-session`); clear it or use *Reset demo data* to start over. No real passwords or records are stored.
- Uploaded documents are not stored anywhere (metadata, plus a small thumbnail for images). Posters are downscaled to ≤1000 px and kept as data URLs.
- Emails/notifications are in-app only.
- The posters are **demonstration content**. Only dates/times/prices printed on a poster are used. Events with no printed date show "Date to be confirmed". Two poster dates have no printed year (Annual Talent Show 5 Oct, ViDE musical 25 Nov) and are assumed 2026 for demo purposes, flagged on the event page. "Happening today" is computed from the real Asia/Colombo date, never from poster text.
- Sinhala titles: only the MedKel subtitle that is clearly legible on its poster is transcribed; verify others with the organisers.

## Backend integration (Spring Boot / JWT / MongoDB)

`src/services/config.ts` reads `VITE_API_MODE` and `VITE_API_BASE_URL` and lists the endpoint map (login, society registration/verification, request submit, decisions, venue availability/reservations, publication, notifications, reports). To integrate: implement the same function signatures as the `api` object in a `services/http.ts` (JWT in an `Authorization` header, HTTP-only refresh cookie recommended), switch `api` to it based on `VITE_API_MODE`, and replace `useDB()` reads with TanStack Query hooks (`useApiQuery` is the seam). Keep the internal permission application and the public event listing as separate documents/endpoints, and never return private approval comments or student numbers from public endpoints.

## Remaining university policy confirmations

1. **The official Event Permission Form PDF was not in `ref.zip`.** The 6-step form follows the structure suggested in the brief; every label, mandatory field, declaration and conditional requirement must be checked against the official form (the UI says so).
2. Exact intermediate approval order, which authorities are conditional (Arts Council, Sports and Venue Officer rules here are proposals), and faculty-specific routing.
3. Minimum lead time between submission and event (14 days is a placeholder).
4. When a venue is reserved (prototype: pending hold on submission, confirmed after Director approval and an availability re-check).
5. Verified venue capacities, facilities and booking rules (shown as "to be verified").
6. Official branding/logo, contact details, privacy policy, terms and accessibility statement.
7. Required supporting documents list and retention policy; who may publish events (prototype: administrator).
