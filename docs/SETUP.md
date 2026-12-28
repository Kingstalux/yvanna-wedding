# Setup, environment and deployment

This covers local development, environment variables, deploying to Supabase and Vercel, and the checklist before invitations go out. No secret appears in this repository: real keys live in git-ignored `.env.*.local` files and in Vercel.

There are **two completely separate databases**:

| | Local development | Production |
| --- | --- | --- |
| Where | Docker on your machine (`supabase start`) | A Supabase cloud project |
| Used by | `npm run dev`, tests | The Vercel site |
| Keys live in | `.env.local` | Vercel → Environment Variables (optionally `.env.production.local`) |
| Data | Seeded test data (`supabase/seed.sql`) | Real guests only; the seed is **never** applied |

Nothing done locally can touch production. `.env.local` points at `127.0.0.1`, and the only command that writes to production is `npm run db:push:prod`, which needs an explicit `supabase link`.

---

## 1. Local development

Requirements: Node 22+ and Docker Desktop.

```bash
npm install
npm run db:start            # starts the local Supabase stack (first run downloads images)
npm run db:status           # prints the local API URL and the anon / publishable key
cp .env.example .env.local  # then paste the local URL + anon key
npm run db:reset            # first time only: applies supabase/migrations + seed.sql
npm run dev                 # http://localhost:5200
```

The Supabase CLI is pinned in `devDependencies`, so everyone runs the same version.

Local ports: API 54421 · DB 54422 · Supabase Studio 54423 · Mailpit 54424 · Vite 5200 (preview 5201).

### Test data (local only)

| Link | Who | What it shows |
| --- | --- | --- |
| `/i/demo` | Famille Kamga | No reply yet; an older invitation listed for review |
| `/i/demo-oui` | Paul & Marie (couple) | Accepted both ceremonies, seated at Améthyste |
| `/i/demo-non` | Sandrine | Declined, with a published wish |
| `/i/demo-trad` | Tante Odile | Older invitation limited to the traditional wedding |
| `/i/demo-ami` | Jean-Claude | Accepted Yaoundé only, same table as Paul & Marie |
| `/i/demo-couple` | Jean & Marie Dupont | Couple invitation in English, no reply yet |

The local studio is at <http://localhost:5200/admin>. The seed creates the account `admin@local.test` / `local-admin-2027`. It exists **only** in the local database and isn't a production credential.

### Checks

```bash
npm run typecheck && npm run lint && npm test   # TypeScript, oxlint, Vitest
npm run test:db                                 # pgTAP database rules
npm run check:rls                               # acts as a stranger and as test guests
npm run build && npm run preview                # production build on :5201
```

### Changing the database

1. Add a new file in `supabase/migrations/`. Never edit one that has been pushed.
2. Apply it locally with `npx supabase migration up`. That keeps your local data; `db:reset` wipes the local database and storage.
3. Regenerate the TypeScript types: `npm run db:types`.
4. Add or adjust pgTAP tests in `supabase/tests/database.test.sql`, then `npm run test:db`.

### Brand assets

The originals are in `brand/`. `python3 scripts/brand-assets.py` (needs Pillow) rebuilds the logo, favicons, fabric photos and `og-image.jpg` in `public/`.

---

## 2. Environment variables

Only variables starting with `VITE_` reach the browser. The app needs no other secrets.

| Variable | Required | Local value | Production value | Where it's set |
| --- | --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | yes | `http://127.0.0.1:54421` | `https://<project-ref>.supabase.co` | `.env.local` / Vercel |
| `VITE_SUPABASE_ANON_KEY` | yes | printed by `npm run db:status` | Supabase → Project settings → API keys → anon / publishable | `.env.local` / Vercel |
| `VITE_SITE_URL` | no | empty | the public address, no trailing slash | Vercel (for WhatsApp link previews) |

- The **anon / publishable key is designed to be public**: Row Level Security decides what it can do.
- **Never** put the `service_role` / secret key in any variable, file or Vercel setting. This app never needs it.
- `.env.local`, `.env.production.local` and every other `.env.*` file except `.env.example` are git-ignored.
- `.env.production.local` is optional. It's used only by `npm run check:rls:prod`, which reads and writes nothing.

---

## 3. Deploying

### Supabase (production database)

1. **Create a project.** Pick the region closest to the guests and save the database password in a password manager.
2. **Link and push the schema:**
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npm run db:push:prod        # applies supabase/migrations only, never seed.sql
   ```
3. **Authentication → Sign In / Providers:**
   - Email provider: **on**.
   - **Allow new users to sign up: off.** Nobody can create an account from the site.
   - URL configuration: set the Site URL to the Vercel domain, and add `https://<domain>/admin/reset-password` to the redirect URLs.
4. **Give someone studio access:** go to Authentication → Users → *Add user*, enter an email and password, and tick *Auto confirm*. Then, in the SQL editor:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = '<their-email>';
   ```
   To remove access later, delete that row, or the user.
5. **Optional:** put the production URL and anon key in `.env.production.local` and run `npm run check:rls:prod`.

### Vercel (the site)

1. Import the repository: framework preset **Vite**, build command `npm run build`, output folder `dist`.
2. Set the environment variables from section 2 for **Production** only. Don't point Preview deployments at the production database.
3. `vercel.json` already handles these:
   - rewrites every path to `index.html`, so `/i/<code>` and `/admin/...` work on refresh;
   - adds `noindex` and the security headers;
   - caches `/assets` for a year.
4. Every push to `main` deploys.

### Release order

1. Push the database change: `npm run db:push:prod`.
2. Check it with a read-only query, e.g. `npx supabase db query --remote --read-only "…"`.
3. Push the code. The front end is written to work with both the old and the new schema during the switch.

---

## 4. Before sending invitations

Work through the studio (`/admin`) on production:

- [ ] **Programme:** times, places and map links for each ceremony. Use *Tester ce lien* for each map search, and untick "horaire à confirmer" once a time is final.
- [ ] **Pagne** (the wedding fabric):
  - set the price, description, photo, optional option groups (e.g. sizes) and maximum quantity;
  - guests reach it from the dress code's button, so keep *Code vestimentaire* shown.
- [ ] **Pagne → Paiement:** the two Mobile Money accounts and their networks, as confirmed by the couple. The same accounts are shown for money gifts.
- [ ] **Musique:** upload only an audio file the couple owns or is licensed to use.
- [ ] **Photos:** the welcome photo (computer 16:9, optional phone 9:16), then the gallery. Up to three photos can be marked *Introduction*.
- [ ] **Textes:** the introduction, the letter (it opens with the guest's name), the dress code (two options: the pagne or an elegant outfit) and the wedding colours.
- [ ] **Notre histoire / Cadeaux & dons:** replace the placeholder chapters and add gifts. *Vue d'ensemble* shows or hides the money-gift option.
- [ ] **Tables:** rename or resize them, and hold seats back if needed.
- [ ] **Vue d'ensemble:**
  - the reply deadline and the countdown date;
  - the WhatsApp messages in FR and EN, which must contain `{link}`;
  - which sections are shown.
- [ ] **Invités:**
  - add invitations (individual or couple, with the language and, optionally, a table), or import the Excel template;
  - send them with the WhatsApp button. Nothing is sent automatically.
- [ ] Preview with *Aperçu du site*. While you're signed in to the studio, previews aren't counted as the guest opening their invitation.

How the rules behind these screens are enforced: [WORKFLOWS.md](WORKFLOWS.md) and [DATABASE.md](DATABASE.md).
