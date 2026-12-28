# Architecture

A static React app talks straight to Supabase: there's no application server. Every rule that matters runs inside PostgreSQL, so neither a guest nor a curious visitor can get around it from the browser.

## System overview

```mermaid
flowchart TB
  subgraph Clients
    G["Guest (phone)<br/>personal link /i/:token"]
    C["Couple (browser)<br/>studio /admin"]
  end
  subgraph Vercel
    SPA["React 19 SPA<br/>hashed assets (1-year cache)<br/>index.html rewrite, noindex, security headers"]
  end
  subgraph Supabase
    AUTH["Auth<br/>email + password<br/>sign-ups disabled"]
    REST["PostgREST<br/>/rpc/* functions<br/>/rest/* tables"]
    subgraph PG [PostgreSQL]
      PUB["public schema<br/>16 tables, RLS on all<br/>guest + studio functions"]
      PRIV["private schema<br/>helpers: token lookup, seats, JSON builders"]
      TRG["triggers<br/>capacity, normalisation, audit stamps"]
    end
    STO["Storage<br/>media: public read, couple writes<br/>rapa-proofs: private"]
  end
  G --> SPA
  C --> SPA
  SPA -- "anon key + token in RPC args" --> REST
  SPA -- "JWT after sign-in" --> REST
  SPA --> AUTH
  SPA --> STO
  REST --> PUB
  PUB --> PRIV
  PUB --> TRG
```

## Two trust paths

### A guest opens their link

```mermaid
sequenceDiagram
  participant B as Guest browser
  participant R as PostgREST (anon)
  participant F as get_invitation()
  participant D as Tables (RLS, no anon access)
  B->>R: rpc/get_invitation { p_token }
  R->>F: execute (granted to anon)
  F->>D: private.guest_for_token(token)
  alt unknown or removed token
    F-->>B: null, so the site shows "This invitation is personal"
  else valid
    F->>D: read settings, programme, photos, approved wishes, own reply, own orders
    F-->>B: one JSON document with only this guest's data
  end
```

The function is `security definer`: it runs with the rights of the function's owner and can read closed tables, but it builds its answer field by field. Private settings, other guests' names and tablemates are never included.

### The couple uses the studio

```mermaid
sequenceDiagram
  participant B as Studio
  participant A as Supabase Auth
  participant R as PostgREST (authenticated)
  participant D as PostgreSQL
  B->>A: email + password
  A-->>B: JWT (sub = user id)
  B->>R: select from guest_list / update guests ...
  R->>D: RLS check: is_admin() looks for the user in admins
  D-->>B: rows, or nothing if not an admin
  B->>R: rpc/seat_waiting, rpc/purge_guest ...
  R->>D: private.require_admin() runs first, or the call fails
```

Plain edits go straight to the tables under RLS. Operations with several steps (import, auto-seating, regenerating a link, permanent delete) are studio functions that call `private.require_admin()` first.

## Front end

| Area | How it's built |
| --- | --- |
| Routing | `react-router`. `/i/:token` is the invitation; `/i/:token/cadeaux` and `/i/:token/rapa` (gifts, fabric) and the whole `/admin/*` studio are loaded on demand, so guests never download the studio. |
| Data | React Query. A guest page is one `get_invitation` call. Every studio change refreshes the affected queries (`src/admin/queries.ts`). |
| Two looks, one app | `RootLayout` marks `<html data-area="guest" \| "studio">`. Guest-only typography and colours are scoped to it, so the studio keeps its own working style. |
| Languages | Guest texts in `src/i18n/{fr,en}.ts`, studio texts in `src/admin/i18n/messages/*`. The guest language comes from the invitation and can be switched; the studio language is per account. |
| Errors | Database functions raise short codes (`table_full`, `rsvp_closed`, `rate_limited`…). The client maps them to translated sentences (`src/guest/api.ts`, `studioErrorMessage`). |
| Heavy parts | The Excel library is imported only when exporting or importing. Photos are compressed in the browser before upload (`src/lib/upload.ts`). |
| Motion | GSAP for the envelope and section reveals. Everything is reduced under `prefers-reduced-motion`. |

## Back end

- **Public functions** are the API: guest functions take the token, and studio functions check the admin.
- **The `private` schema** holds helpers, such as token lookup, seat counting and the JSON builders. It isn't exposed through the API.
- **Triggers** keep invariants true whatever the caller does: table capacity, couple = 2 places, freeing a seat when a guest declines, and who reviewed a payment and when.
- **Concurrency:**
  - Every seating change takes a transaction-scoped advisory lock, because capacity spans many rows.
  - Attaching a payment proof locks its order, and saving a reply locks the wish that travels with it (`for update`). The reply itself is an upsert on its primary key.
  - A gift reservation is a plain insert protected by its primary key, so a double tap is harmless.

## Deployment

- **Vercel** builds on every push to `main` (`tsc -b && vite build`).
  - `vercel.json` rewrites every path to `index.html`.
  - It sends `noindex`, `no-referrer`, `nosniff` and `DENY` framing headers.
  - It caches `/assets/*` for a year; file names are content-hashed.
- **Supabase:** one production project. The schema changes only through files in `supabase/migrations`, applied with `supabase db push`.
- **Release order:**
  1. Database first; check it with a read-only query.
  2. Then push the client.
  3. The client is written to tolerate both the old and the new schema during the switch.

## Known limits and trade-offs

- **No server-side rendering.** That's fine for a private, `noindex` site; link previews use a static image.
- **One global seating lock.** It serialises seat changes. That's right for hundreds of guests; at larger scale it would become a per-table lock.
- **One environment besides local.** There's no staging project, and CI doesn't run the migrations and pgTAP yet. Both would be the next steps for a team.
- **Rate limits are counted in the database**: 10 fabric orders and 5 money-gift notices a day per invitation. An edge rate limiter would stop floods earlier.
- **Tokens travel in the URL.** Mitigations: `Referrer-Policy: no-referrer`, `noindex`, regenerable links, and removed invitations stop working.
