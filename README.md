# KLN Eventz

KLN Eventz is a University of Kelaniya event and merchandise management prototype. Visitors can explore the calendar, browse societies and use guest checkout. Society representatives submit requests, officers review them in sequence, and the director makes the final decision.

## First-time setup

Choose one way to run KLN Eventz. The instructions below work in **Windows PowerShell** and **macOS Terminal**. Follow the block for your operating system when commands differ.

| Goal | What to install | Steps |
|---|---|---|
| Explore the interface using browser storage | Git and Node.js | Follow steps 1–3, then [start the browser demo](#browser-demo) |
| Run the full project with Docker (recommended for the team) | Git, Node.js, JDK 21, Maven and Docker Desktop | Follow steps 1–6 using option A |
| Run the full project without Docker | Git, Node.js, JDK 21, Maven and PostgreSQL 17 | Follow steps 1–6 using option B |

### 1. Install the tools

1. Install [Git](https://git-scm.com/downloads/) and [Node.js](https://nodejs.org/en/download) with npm. Choose an LTS release of Node.js, version 22.12 or newer.
2. For the full project, install [Temurin JDK 21](https://adoptium.net/temurin/releases/?version=21) for your operating system and processor. Choose the JDK package. Set `JAVA_HOME` to the JDK installation directory if the installer offers that option.
3. Install [Apache Maven](https://maven.apache.org/install.html). On Windows, extract the Maven binary ZIP and add its `bin` folder to your user `Path`. On macOS with Homebrew, run `brew install maven`.
4. Choose **one** database option. For Docker, install Docker Desktop for [Windows](https://docs.docker.com/desktop/setup/install/windows-install/) or [Mac](https://docs.docker.com/desktop/setup/install/mac-install/). For a direct installation, use the [PostgreSQL installer](https://www.postgresql.org/download/) and select version 17. Keep the administrator password you choose during installation.

Open a new terminal after installation. Check the tools you installed.

```sh
git --version
node --version
npm --version
java -version
mvn -version
```

For the browser demo, only the first three commands are needed. For the full project, check that `mvn -version` reports Java 21. On a Mac with multiple JDKs, run `export JAVA_HOME=$(/usr/libexec/java_home -v 21)` in the backend terminal. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

### 2. Get the project

If you already have the project, open its folder and skip the clone command. Otherwise, open a terminal in the directory where you keep your projects and run the following.

```sh
git clone https://github.com/zilvy03/kln-eventz.git
cd kln-eventz
git status
```

If prompted, sign in with the GitHub account that has repository access. Check that you see `frontend/`, `backend/` and `docker-compose.yml` together. If they are missing, check with the team which branch contains the PostgreSQL setup before continuing.

**Run all remaining commands from this folder**, including in each new terminal. In VS Code, use **File → Open Folder** to open the repository, then **Terminal → New Terminal**.

### 3. Install frontend dependencies

Run once after cloning and again when the team updates `frontend/package-lock.json`.

**Windows**

```powershell
npm.cmd --prefix frontend ci
```

**macOS**

```sh
npm --prefix frontend ci
```

Maven downloads backend dependencies on its first run. If you only need the [browser demo](#browser-demo), skip the database and backend steps.

### 4. Set up PostgreSQL

#### Option A — Docker Desktop

Start Docker Desktop and wait for the engine to start. On Windows, use Linux containers. Check that both commands return version information.

```sh
docker version
docker compose version
```

Generate a private database password **once per checkout**. Skip this command if `backend/.env.local` already exists. The command works on both platforms and refuses to overwrite the file.

```sh
node -e "require('fs').writeFileSync('backend/.env.local','DB_PASSWORD='+require('crypto').randomBytes(32).toString('hex')+'\n',{flag:'wx'})"
```

Start the database and check its status.

```sh
docker compose --env-file backend/.env.local up -d --wait postgres
docker compose --env-file backend/.env.local ps
```

The first run downloads PostgreSQL 17 and creates the database, login role and persistent volume. Wait for `healthy`. Continue to step 5.

#### Option B — Native PostgreSQL without Docker

Start your local PostgreSQL service on port 5432. Open pgAdmin’s **Query Tool** against the `postgres` database as a database administrator, or connect using `psql -U postgres -d postgres` if that is your administrator account.

Create the login role once. Replace the example password with your own private password. A long random alphanumeric value works in both SQL and the local configuration file.

```sql
CREATE ROLE kln_eventz WITH LOGIN PASSWORD 'REPLACE_WITH_YOUR_PASSWORD';
```

Run the following statement separately with autocommit enabled.

```sql
CREATE DATABASE kelaniya_events_demo OWNER kln_eventz;
```

Create `backend/.env.local` in your editor. Use the password you assigned to `kln_eventz` above.

```dotenv
DB_USER=kln_eventz
DB_PASSWORD=REPLACE_WITH_YOUR_PASSWORD
DB_URL=jdbc:postgresql://127.0.0.1:5432/kelaniya_events_demo
```

If your database and role already exist, use their credentials and skip the SQL commands. The role needs permission to create tables in the target schema. Spring Boot creates the workspace table on startup.

### 5. Start the backend and frontend

Keep `backend/.env.local` private. Git ignores this file. Each collaborator creates their own copy. Never put database passwords in `frontend/`.

**Terminal 1 — Spring Boot**

```sh
mvn -f backend/pom.xml spring-boot:run
```

Wait for `Started DemoApplication`. Leave this terminal open. The backend listens on `127.0.0.1:18080`.

**Terminal 2 — React with PostgreSQL**

Windows PowerShell

```powershell
npm.cmd --prefix frontend run dev:postgres
```

macOS Terminal

```sh
npm --prefix frontend run dev:postgres
```

### 6. Check that everything works

1. Open [http://localhost:3000](http://localhost:3000). Guests can explore events and the shop immediately.
2. Select **Staff login** and sign in with `president@demo.kln` and password `demo` on a fresh workspace.
3. Open **Create Merchandise Request**, enter a sample item name and select **Save draft**. Refresh **My Requests** in the same browser profile and confirm the draft is listed.
4. To confirm that PostgreSQL received a save, open a third terminal and run the command below for Docker. For native PostgreSQL, run the query inside the quotes in pgAdmin against `kelaniya_events_demo`.

```sh
docker compose --env-file backend/.env.local exec postgres psql -U kln_eventz -d kelaniya_events_demo -c "SELECT count(*) AS workspaces, max(revision) AS latest_revision FROM demo_workspaces;"
```

A fresh installation should show at least one workspace after the app opens. In a single workspace, the revision increases when you save a change.

## Stop and restart

Press Ctrl+C in the frontend and backend terminals. Docker users can then stop PostgreSQL while keeping the database volume.

```sh
docker compose --env-file backend/.env.local stop postgres
```

**On subsequent days**, start Docker Desktop and run the following command, or start your native PostgreSQL service.

```sh
docker compose --env-file backend/.env.local up -d --wait postgres
```

Repeat [step 5](#5-start-the-backend-and-frontend). Keep the original password file. Changing it alone will not update a password already stored in the database volume. Removing the volume deletes its data.

## Browser demo

After steps 1–3, run `npm.cmd --prefix frontend run dev` on Windows or `npm --prefix frontend run dev` on macOS. Open [localhost:3000](http://localhost:3000). This mode uses browser storage only. Stop it with Ctrl+C before switching to PostgreSQL mode on the same port.

## Troubleshooting

| Symptom | What to check |
|---|---|
| Command not found | Reopen the terminal after installation and check the tool’s `PATH` entry. |
| Maven reports the wrong Java version | Set `JAVA_HOME` to your JDK 21 directory and run `mvn -version` again. |
| Docker cannot connect to the engine | Start Docker Desktop and wait until `docker version` shows a server section. |
| Port 5432 is in use | Check whether native PostgreSQL or another container is already running. Use one database service per port. |
| Password authentication failed | Check the role and password in `backend/.env.local` against the original database credentials. |
| Port 3000 is in use | Stop the previous Vite process before starting another mode. |
| Workspace unavailable | Check the Spring Boot terminal and database status. Vite forwards `/api/demo` to port 18080. If you override `BACKEND_PORT`, set it in both terminals. |
| A teammate’s data is missing | Each developer has a local database and each browser profile has its own workspace key. Git shares code, not database contents. |

## Member 03 operations API

The separate venue, reservation, publication and shop endpoints from [Member 03](backend/MEMBER03.md) use MongoDB. Start MongoDB locally on port 27017 or set MONGODB_URI in the backend terminal for these endpoints. Docker Compose starts PostgreSQL only. The React demo continues to use the PostgreSQL workspace or browser storage. Vite proxies all /api routes to Spring Boot.

## Configuration

| Setting | Default | Purpose |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://127.0.0.1:5432/kelaniya_events_demo` | Spring Boot JDBC connection |
| `DB_USER` | `kln_eventz` | PostgreSQL role |
| `DB_PASSWORD` | Required | Database password, kept outside the frontend |
| `BACKEND_PORT` | `18080` | Set in both terminals if changing the Spring Boot port |
| `VITE_ENABLE_DEV_TOOLS` | See [frontend/.env.example](frontend/.env.example) | Enables development role switching and demo reset when set to `true` |

## Demo accounts

Visitors can browse and check out without signing in. Use **Staff login** at [/login](http://localhost:3000/login) to access a dashboard. Seed accounts start with password `demo`. Use fictional data only.

| Role | Account |
|---|---|
| Society representative (Future Marketers) | `president@demo.kln`, `secretary@demo.kln`, `treasurer@demo.kln` |
| Assistant Student Advisors (two per faculty) | `asa@demo.kln` and `asa3-2@demo.kln` for Commerce & Management. Other faculty indices use `asa0-1@demo.kln`, `asa0-2@demo.kln`, etc. |
| Senior Student Advisor (one per faculty) | `ssa@demo.kln` for Commerce & Management, `ssa0@demo.kln` etc. for the other faculties. |
| Faculty Dean (per faculty) | `dean0@demo.kln` … `dean5@demo.kln` (`dean3` = Commerce & Management) |
| Arts Council / Sports / Venue officer | `arts@demo.kln`, `sports@demo.kln`, `venue@demo.kln` (Dharmaloka), `venue1@demo.kln` (Lecture Theatre), `venue2@demo.kln` (Open-Air Space) |
| Director | `director@demo.kln` |
| Administrator | `admin@demo.kln` |

## Explore the workflows

### Event approval

1. Sign in as a society representative and open **Create Event Request**. The default workflow requires at least 14 days of lead time. Choose a venue, complete the six steps and attach sample documents.
2. Open **Approval Tracking** to see the assigned reviewers. Switch accounts using **Dev roles** if enabled, or sign out and sign in as each reviewer.
3. Reviewers can recommend, request corrections or reject. Faculty, event category and venue determine which stages apply. Venue officers can also record before and after reports in **Venue Inventory**.
4. The director makes the final decision after the required recommendations. Final approval checks venue availability again. Approval and public listing are separate steps.

### Merchandise and customer responses

- **Create Merchandise Request** lets a society enter price, stock, images, supporting documents and questions for buyers.
- For a published item, open **Approved & published → Manage post**. **Overview** shows listing details. **Edit published post** lets a representative change questions, deadlines and the after-purchase message and link.
- Guests choose **Shop → Buy item**, answer required questions and confirm a simulated payment. The shop and checkout filter expired sales when the pages render. Representatives can extend a sale by moving its end time forward.
- **Responses** lists orders and answers. A representative can edit the message and select **Notify all buyers by email**. Orders with a buyer email generate entries in **Admin → System Settings → Demo email outbox**.

## Project structure

```text
KLN_Eventz/
├── frontend/                      React, TypeScript, Vite and Tailwind CSS
│   ├── public/                    Static files
│   └── src/
│       ├── App.tsx                Routes and layouts
│       ├── pages/                 Public, authentication and dashboard screens
│       ├── components/            Reusable UI, calendar and approval components
│       ├── services/              Demo API, state and workspace persistence
│       ├── utils/                 Approval workflow, dates and selectors
│       ├── data/                   Demo accounts, events and workflow defaults
│       ├── assets/                Event posters
│       ├── hooks/                 React hooks
│       ├── styles/                Theme and global styles
│       └── types/                 TypeScript models
├── backend/                       Spring Boot, Spring Data JPA and Hibernate
│   └── src/main/
│       ├── java/edu/kelaniya/events/   Application, controller, entity and repository
│       └── resources/             Database settings and schema.sql
├── docs/                          Project reference material
└── docker-compose.yml             Local PostgreSQL service and data volume
```

### How persistence works

[store.ts](frontend/src/services/store.ts) selects browser storage or the [workspace client](frontend/src/services/workspace.ts). In PostgreSQL mode, Vite proxies `/api/demo` to Spring Boot. On startup, [schema.sql](backend/src/main/resources/schema.sql) creates the table if needed and Hibernate validates the mapping.

The [workspace controller](backend/src/main/java/edu/kelaniya/events/DemoWorkspaceController.java) uses Spring Data JPA to store **one row per browser workspace** in `demo_workspaces`. Each row contains a workspace key, revision and JSON snapshot stored as text. Users, applications, attachments and orders are part of that snapshot.

| Endpoint | Behavior |
|---|---|
| `GET /api/demo/workspace` | Returns the snapshot and revision, or HTTP 404 for a new workspace |
| `PUT /api/demo/workspace` | Creates or updates a snapshot and returns HTTP 204 with the new revision |

Both requests use `X-Demo-Workspace`. Writes include `X-Demo-Revision`, starting at zero. A stale revision returns HTTP 409. Review the latest data before retrying. The entire snapshot has a 12 MiB limit. Oversized writes return HTTP 413.

The first PostgreSQL launch uses the current browser’s local demo data or seeded data. Later visits use the workspace key saved in that browser. A different browser profile gets a separate workspace. Clearing site data can disconnect the browser from its saved workspace. **Reset demo data** replaces the active workspace.

The legacy `dev:mongo` command runs PostgreSQL mode. Existing MongoDB records are not imported automatically.

## Main routes

| Area | Routes |
|---|---|
| Visitors | `/`, `/events`, `/events/:id`, `/calendar`, `/societies`, `/societies/:id`, `/shop`, `/checkout/:id`, `/about` |
| Accounts | `/login`, `/activate`, `/forgot-password`, `/reset-password` |
| Society | `/dashboard/society`, `/dashboard/society/requests/new`, `/dashboard/society/merchandise/new` |
| Post management | `/dashboard/society/published`, followed by `/:id`, `/:id/edit` or `/:id/responses` |
| Staff | `/dashboard/officer`, `/dashboard/director`, `/dashboard/admin` |

See [App.tsx](frontend/src/App.tsx) for the complete route list.

## Development commands

Run from the repository root.

| Command | Purpose |
|---|---|
| `npm.cmd --prefix frontend run typecheck` | Check TypeScript |
| `npm.cmd --prefix frontend run build` | Type-check and build the browser demo into `frontend/dist/` |
| `npm.cmd --prefix frontend run preview` | Serve the last frontend build locally |
| `mvn.cmd -f backend/pom.xml package` | Package the Spring Boot application |

## Prototype limitations

- [api.ts](frontend/src/services/api.ts) handles demo authentication, permissions, approvals and checkout in the browser. Spring Boot persists workspace snapshots. Production use requires server-side authentication and authorization.
- Payments, commissions and email delivery are simulated. Buyer file answers do not store file contents. Google Sheets export and automatic delivery of customer files are unavailable.
- The response deadline is stored and displayed. Checkout currently filters by the sale deadline only.
- The management page expects an existing public listing. A newly approved request can show “Published post not found” before first publication.
- The university branding, contact details, poster dates and approval rules are demonstration material. Confirm official policy, venue capacities, required documents and retention periods before deployment.
