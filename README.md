# Maxwell & Yvanna: wedding invitation platform

A bilingual (French-first) wedding invitation site. Each guest gets a personal link where they can reply for each ceremony, reserve gifts and order the wedding fabric. The couple runs everything from a private studio.

**[Live site](https://yvanna-wedding-7oc8.vercel.app/i/EIpNsJD3FCeq2pFQ?preview=1)** · [Architecture](docs/ARCHITECTURE.md) · [Database & access control](docs/DATABASE.md) · [Workflows](docs/WORKFLOWS.md) · [Setup & deployment](docs/SETUP.md)

> The live link is a real invitation for a real wedding. Please look around freely, but don't send the reply, gift, fabric or wish forms: they write to the couple's live data.

## The problem

One wedding, two ceremonies in two cities (a traditional wedding, then celebrations in Yaoundé), and guests who mostly use WhatsApp on their phones. Guests shouldn't need an account or a password. The couple needs one place to:

- send invitations;
- follow replies per ceremony;
- seat people at the reception;
- keep a gift list;
- check fabric payments.

All of this has to keep each guest's information private from other guests.

## Features

**For guests** (no sign-in: the personal link is the key)
- An envelope opening, then a single page: story, programme, photo gallery, dress code, music.
- A reply for each ceremony. A couple invitation means one link for two people, and each person can say whether they're coming.
- Their reception table's name, shown once they accept for Yaoundé (never who else sits there).
- A gift list with reservations, plus a way to tell the couple they've sent a money gift.
- A fabric order with an uploaded payment proof, and its status ("being checked", "confirmed").
- Wishes in a guest book, and the whole site in French or English.

**For the couple** (the studio at `/admin`, allow-listed accounts only)
- **Guests:** individuals or couples; import and export as Excel; one-tap WhatsApp sending; open tracking; a table chosen when a guest is added.
- **Tables:** capacity, held seats and automatic seating.
- **Content:** programme, texts, story, photos with re-framing, music.
- **Gifts:** gifts and categories, reservations, and announced money gifts.
- **Fabric orders:** a review queue with each payment proof.
- **Guest book:** moderation.
- **Studio language:** FR or EN, independent of the guests' language.

## Architecture

```mermaid
flowchart LR
  G["Guest's phone<br/>/i/:token"] --> V
  C["Couple's browser<br/>/admin"] --> V
  V["Vercel CDN<br/>React 19 SPA (Vite)"]
  V -- "anon key + token" --> API
  V -- "JWT (signed in)" --> API
  subgraph S [Supabase]
    API["PostgREST API<br/>RPC functions + tables"]
    AUTH["Auth<br/>email + password<br/>sign-ups off"]
    DB[("PostgreSQL<br/>RLS on every table<br/>triggers + private functions")]
    ST["Storage<br/>media (public)<br/>rapa-proofs (private)"]
    API --> DB
    AUTH --> DB
    ST --> DB
  end
  V -- "sign in" --> AUTH
  V -- "upload / signed URL" --> ST
```

The trust boundary is in the database:
- **The anonymous role has no table privileges at all.**
- **Guests act only through `security definer` functions.** Each function first resolves the token from the link, and only touches that guest's rows.
- **The couple are authenticated users listed in an `admins` table.** Row Level Security grants them access through `is_admin()`.

## Technology choices

| Choice | Why |
| --- | --- |
| React 19 + Vite + TypeScript | Fast static build; strict types end to end |
| Types generated from the schema | A renamed column or function parameter breaks the build, not production |
| React Query | Caching and refetching after every studio change, with little code |
| Supabase (Postgres, Auth, Storage) | One managed backend and no server to run; the database is the API |
| Business rules in PostgreSQL | The only layer a client can't bypass; transactional and testable |
| Vercel | Static hosting with SPA rewrites, security headers and immutable assets |
| pgTAP + Vitest + oxlint | Database rules, pure logic and code style, each tested where it lives |

## Security at a glance

- Only the public (anon) key reaches the browser; the service-role key isn't used anywhere.
- Guest links carry a random 16-character token. A removed invitation's link stops working, and the couple can issue a new link at any time.
- Default-deny: Row Level Security is on for all 16 tables, and the anon role holds no table privileges.
- Prices, totals, seat counts and payment status are computed or changed only by the database.
- Payment proofs go to a private bucket. A guest can upload exactly one file per pending order. The couple reads proofs through 5-minute signed URLs.

Details: [docs/DATABASE.md](docs/DATABASE.md#access-control).

## Quick start

Requirements: Node 22+ and Docker Desktop.

```bash
npm install
npm run db:start                 # local Supabase in Docker
cp .env.example .env.local       # paste the URL + anon key from `npm run db:status`
npm run db:reset                 # first time only: migrations + seed data
npm run dev                      # http://localhost:5200
```

Test invitations, the local studio login, environment variables and deployment: [docs/SETUP.md](docs/SETUP.md).

## Quality checks

```bash
npm run typecheck && npm run lint && npm test   # TypeScript, oxlint, Vitest
npm run test:db                                 # 65 pgTAP tests of the database rules
npm run check:rls                               # acts as a stranger and as guests, tries to reach private data
```

## Project structure

```text
src/
  guest/        invitation pages, sections, cover animation, guest API calls
  admin/        the couple's studio: pages, components, studio translations
  i18n/         guest texts (fr.ts, en.ts)
  lib/          shared helpers: Supabase client, phone, money, uploads, time
  components/   shared UI: buttons, dialogs, form fields, icons
supabase/
  migrations/   forward-only SQL: schema, RLS, functions, storage, content
  tests/        pgTAP database tests
  seed.sql      local test data only (never applied to production)
scripts/        RLS checker, brand-asset builder
docs/           architecture, database, workflows, setup
```
