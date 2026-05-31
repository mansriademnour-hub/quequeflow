# QueueFlow

A real-time **queue management system (QMS)** for a public administration (e.g. a town hall or
*daïra*). Citizens take a numbered ticket from a touch-screen kiosk, wait while a public display
calls the numbers, and are served by agents at counters — while a supervisor monitors the branch live
and an administrator configures services and reads statistics.

The defining feature is **real-time synchronisation**: when an agent calls a ticket, the waiting-room
display, the supervisor dashboard and the other agents all update **instantly**, with no refresh. All
state is persisted in a real database, and the whole interface works in **French, English and Arabic**
(including right-to-left layout for Arabic).

---

## Features

- **Kiosk** — pick a service (standard or priority), get a numbered ticket, estimated wait, printable.
- **Public display** — large "now serving" number, upcoming tickets grouped by service, audio + spoken
  call announcements, scrolling announcement ticker.
- **Agent station** — call next / recall / mark absent / close, transfer a ticket to another service,
  collect a 1–5 satisfaction rating; each agent is locked to their own counter.
- **Supervision** — live KPIs with day-over-day trends, overload alerts, per-counter status grid with
  agent reassignment, hourly traffic chart, and a Demo Mode that simulates activity.
- **Administration & statistics** — full CRUD for services / counters / agents / announcements (with
  3-language fields), analytics dashboard (volumes, waiting & handling times, satisfaction) with
  CSV / PDF export.
- **Role-based security** — admin / supervisor / agent, enforced on the server (hashed passwords,
  signed-cookie sessions).
- **Internationalisation** — FR / EN / AR with full RTL support, for both interface and content.

## Tech stack

- **Nuxt 3** (Vue 3, Nitro server) · **TypeScript**
- **Socket.io** — real-time synchronisation across all screens
- **Prisma** ORM + **SQLite** database
- **Tailwind CSS** · **Pinia** · **Chart.js** · **@nuxtjs/i18n** · **bcryptjs**

## Getting started

Requires **Node.js 18+**.

```bash
# 1. install dependencies
npm install

# 2. set up the environment (just rename — no edits needed for local dev)
mv .env.example .env        # Windows: rename .env.example to .env

# 3. start the app
npm run dev                 # → http://localhost:4500
```

The repository ships with a ready-to-use database (`prisma/dev.db`) containing demo data, so the app
works immediately. To rebuild a fresh database from migrations and seed data at any time:

```bash
npm run db:reset
```

### Demo accounts

All passwords are `demo`.

| Username | Role | Access |
|---|---|---|
| `admin` | Administrator | Everything (administration, statistics, supervision) |
| `superviseur` | Supervisor | Supervision + an agent station |
| `agent1` … `agent4` | Agent | Their own counter |

Open each screen in its own browser window to see the real-time updates: `/kiosk`, `/display`,
`/agent`, `/supervisor`, `/admin`.

## Project structure

```
pages/         the screens (kiosk, display, agent, supervisor, admin/*)
components/    reusable UI (charts, language switcher, dialogs, …)
composables/   front-end logic (socket connection, audio announcer, auth, i18n content)
server/        REST API endpoints, Socket.io plugin, auth middleware & utils
prisma/        schema, migrations, seed, SQLite database
i18n/locales/  fr.json · en.json · ar.json
shared/        shared constants (services, statuses, roles)
```

## Available scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server on port 4500 |
| `npm run build` | Production build |
| `npm run db:reset` | Reset the database (migrate + seed) |
| `npm run db:seed` | Seed demo data |
| `npm run i18n:check` | Verify all three locales have matching keys |

---

© 2026 — QueueFlow.
