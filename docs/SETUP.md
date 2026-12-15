# Maxwell & Yvanna — setup, deployment and launch

The invitation is a React single-page app (Vite) on Vercel with Supabase for the
database, sign-in and file storage. There are **two completely separate
databases**:

| | Local development | Production |
| --- | --- | --- |
| Where | Docker on your machine (`supabase start`) | A Supabase cloud project |
| Used by | `npm run dev`, tests | The Vercel site |
| Keys live in | `.env.local` | Vercel → Environment Variables (and optionally `.env.production.local`) |
| Data | Seeded test data (`supabase/seed.sql`) | Real guests only — the seed is **never** applied |

Nothing you do locally can touch production: `.env.local` points at
`127.0.0.1:54421`, and the only command that writes to production is
`npm run db:push:prod`, which needs an explicit `supabase link`.

---

## 1. Local development

Requirements: Node 22+, Docker Desktop.

```bash
npm install
npm run db:start          # starts the local Supabase stack (first run downloads images)
npm run db:status         # prints the API URL and the anon / publishable key
cp .env.example .env.local   # then paste the local URL + anon key
npm run db:reset          # first time only: applies supabase/migrations + seed.sql
npm run dev               # http://localhost:5200
```

The Supabase CLI is pinned in `devDependencies` (`npx supabase …` or the npm
scripts use it), so everyone runs the same version.

Local ports (chosen so they never clash with the original `wedding` project):
API 54421 · DB 54422 · Studio 54423 · Mailpit 54424 · Vite 5200.

### Test data

| Link | Who | What it shows |
| --- | --- | --- |
| `/i/demo` | Famille Kamga (1 place) | No reply yet; listed in the studio as an older invitation for 4 |
| `/i/demo-oui` | Paul & Marie (couple) | Accepted both ceremonies, table Améthyste |
| `/i/demo-non` | Sandrine | Declined (her wish is published) |
| `/i/demo-trad` | Tante Odile | Older invitation limited to the traditional wedding |
| `/i/demo-ami` | Jean-Claude | Accepted Yaoundé only, same table as Paul & Marie |
| `/i/demo-couple` | Jean Dupont & Marie Dupont | Couple invitation in English, no reply yet |

Studio: <http://localhost:5200/admin> — `admin@local.test` / `local-admin-2027`
(exists only in the local seed). Table Saphir holds 2 seats back for the officiants.

### Checks

```bash
npm run typecheck && npm run lint && npm test   # TypeScript, oxlint, unit tests
npm run test:db                                 # pgTAP database rules (local)
npm run check:rls                               # behaves like a stranger + two guests (local)
npm run build && npm run preview                # production build on :5201
```

After adding a migration: `npx supabase migration up` then `npm run db:types`.
Avoid `npm run db:reset` once you have uploaded songs or photos locally: it
empties the local database and storage.

### Logo, favicons and Rapa photos

The originals supplied by the couple are in `brand/` (logo1 = guest site,
logo2 = studio icon, rapa1/rapa2 = the fabric). `python3 scripts/brand-assets.py`
(needs Pillow) rebuilds everything in `public/` from them: the transparent logo,
both sets of favicons, the two Rapa photos and `og-image.jpg`. The Rapa photos
are always shown; a photo uploaded in Studio → Rapa is added in first place.

---

## 2. Production database (Supabase cloud)

1. **Create the project.** The free plan allows two active projects per
   organisation and the existing organisation already has two, so either create
   a new organisation (free) or use a paid plan. Region: choose the closest to
   Cameroon (e.g. `eu-west`/Frankfurt). Save the database password.
2. **Link and push the schema** (from this folder):
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npm run db:push:prod        # applies supabase/migrations only — never seed.sql
   ```
3. **Authentication → Sign In / Providers:**
   - Email provider: **on** (the couple signs in with email + password).
   - **Allow new users to sign up: off.** Nobody can create an account from the site.
   - URL configuration → Site URL: your Vercel domain; add
     `https://<domain>/admin/reset-password` to the redirect URLs.
4. **Create the couple's account:** Authentication → Users → *Add user* →
   email + password, "Auto confirm". Then, in the SQL editor:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'the-couples-email@example.com';
   ```
   Repeat for a second account if both want their own login.
5. **Keys:** Project settings → API keys. You need the project URL and the
   **anon / publishable** key. The service-role / secret key is never needed by
   this app — do not copy it anywhere.
6. Optional: put the prod URL + anon key in `.env.production.local` (git-ignored)
   and run `npm run check:rls:prod`. It only reads; it writes nothing.

---

## 3. Vercel

1. Import the repository; framework preset **Vite**, build `npm run build`,
   output `dist`.
2. Environment variables (**Production** only):
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — the cloud project's values.
   - `VITE_SITE_URL` — the site's public address without a trailing slash
     (e.g. `https://maxwell-yvanna.vercel.app`, or your own domain). It makes
     WhatsApp show the logo picture when an invitation link is shared.
   Don't add Preview/Development values pointing at production.
3. `vercel.json` already rewrites every path to `index.html` (so `/i/<code>`
   and `/admin/...` links work on refresh), adds `noindex` and security headers,
   and caches `/assets` for a year.
4. **Google Analytics (optional).** Which sections guests look at and use.
   - analytics.google.com → *Admin → Create → Property* (time zone
     Cameroon/Africa-Douala), then *Data streams → Web* with the site address.
     Copy the **Measurement ID** (`G-…`).
   - In that stream's *Enhanced measurement* settings, turn **off** "Page
     changes based on browser history events" (the site sends its own page
     views, without the invitation code) and "Form interactions".
   - Vercel → Environment Variables: `VITE_GA_MEASUREMENT_ID` = the `G-…` id,
     type **Config**, Production. Redeploy.
   - GA → *Admin → Custom definitions → Create custom dimension* (event scope)
     for `section`, `lang`, `state`, `event_kind` and `method`, so they appear in
     reports. *Admin → DebugView* shows events live while you test.
   - How it behaves: guest pages only (never `/admin` or the studio preview),
     cookieless (Consent Mode, all storage denied: nothing is stored on the
     guest's phone, and Google's numbers are estimates), and pages are reported
     as `/invitation`, `/invitation/cadeaux`, `/invitation/rapa` — no names,
     codes, answers or messages are ever sent.
   - Events: `invitation_open`, `section_view` (section), `nav_click`
     (section), `lang_switch`, `music_toggle`, `gifts_page_open`,
     `gift_reserve`, `donation_start`, `donation_sent`, `rapa_page_open`,
     `rapa_order_start`, `rapa_order_sent`, `rsvp_sent`, `gallery_photo_open`,
     `directions_click`. In GA: *Reports → Engagement → Events*, or *Explore*
     with the `section` dimension.

---

## 4. Before sending invitations — checklist

Open the studio (`/admin`) on production and work through:

- [ ] **Programme:** confirm the civil wedding time at the Mairie d'Efoulan
      (seeded as 10:00 with "horaire à confirmer"). Untick "Horaire à confirmer"
      once known. Check each "Recherche Google Maps" with *Tester ce lien*.
- [ ] **Programme → tenue demandée:** fill in only what the couple decides.
- [ ] **Rapa:** price (4 000 FCFA by default), description, photo of the fabric,
      options (e.g. sizes) if any, maximum quantity. Guests reach the Rapa on its
      own page (`/i/<code>/rapa`) through the *Procurez-vous votre Rapa* button in
      the dress code's traditional-wedding card, so keep *Code vestimentaire* on.
      Yaoundé-only invitations don't see it.
- [ ] **Rapa → Paiement:** the two numbers are prefilled with their networks
      (656 95 27 79 = Orange Money, 678 65 36 56 = MTN Mobile Money), as the couple
      confirmed. The same accounts are shown for gifts of money.
- [ ] **Logos (optional):** to use the official MTN / Orange artwork, replace
      `src/assets/pay/mtn-momo.svg` and `src/assets/pay/orange-money.svg`
      (same names) with files the couple is allowed to use, then redeploy.
- [ ] **Musique:** upload the licensed audio file the couple owns/has bought
      (Moses Bliss, "For Life"). Do not upload a file ripped from a streaming site.
- [ ] **Photos:** the welcome photo for computer (16:9) and phone (9:16;
      optional, phones otherwise show the middle of the computer one). After
      choosing a file, drag and zoom to frame it; *Recadrer* adjusts it later
      from the kept original. Then the couple's
      photos. Tick *Introduction* on up to three for the collage near the top:
      only those show there, and they are left out of the gallery carousel.
      With none ticked, the first three are used in both.
- [ ] **Textes:** introduction, letter (it opens by itself with the guest's
      name, "À vous, Sandrine," or both names for a couple), general dress code,
      the dress for each day (traditional / Yaoundé; day 2 is pre-filled) and the
      wedding colours (swatches; purple, gold and ivory by default). Without any
      dress-code text, guests read "La tenue vous sera précisée prochainement".
- [ ] **Notre histoire / Cadeaux:** replace the placeholder chapters, add gifts.
      In *Réglages*, *Dons (dans « Cadeaux »)* shows or hides the "Faire un don" option
      on the gift page (the invitation itself only links to that page).
- [ ] **Tables:** 30 gemstone tables of 10 are created; rename or resize as needed.
      Guests who accept the Yaoundé celebrations are seated automatically.
      *Places réservées* holds seats back on a table (with a note) — they are
      never given to guests automatically.
- [ ] **Réglages:** RSVP deadline, countdown date, WhatsApp messages FR and EN
      (must contain `{link}`), sections to show. The dates and places shown in the
      welcome, the countdown, the reply cards and the table card all come from
      the *Programme*.
- [ ] **Invités:** add each invitation (individual, or couple with two names and
      two numbers) and its language, or import the list (download *Modèle*:
      Nom, Téléphone, Nom 2, Téléphone 2, Langue — an individual invitation is
      for 1 person, a couple's for 2). Send with the WhatsApp
      button; a couple has one button per person, both with the same link.
      Nothing is sent automatically.
- [ ] **Studio language:** FR | EN at the top of the menu; it is remembered on
      the device and in the account, and never changes the guests' language.
- [ ] Preview with the *Aperçu du site* button: while you are signed in to the studio, these visits are not counted as the guest opening the invitation.

## 5. How the important rules are enforced

- Guests have **no direct table access**. Every guest action is a database
  function that takes the 16-character code from their link and only touches
  that guest's data. Strangers without a valid code get nothing.
- **Rapa orders** are always created as *à vérifier*; the total is computed by
  the database from the configured price; the payment number must be one of
  the configured numbers. Only the couple can mark an order verified or
  refused, and the database records who did it and when.
- **Payment proofs** go to a private storage bucket. A guest can upload one
  file per pending order within two hours of ordering; only the couple can view
  proofs (through 5-minute signed links).
- **Gifts:** any number of guests can reserve the same gift, with no limit per
  guest. Guests see only how many people reserved each gift; the names are
  visible only in the studio. One guest can't reserve the same gift twice.
- **Tables (20 February reception only):** capacity is enforced by the
  database. Accepting with the Yaoundé celebrations seats the guest at the
  fullest table that still has room; declining or dropping Yaoundé frees the
  seat. Guests coming only to the traditional wedding have no table and can't
  be given one. A pending invitation keeps room for its places (1, or 2 for a
  couple). Seats the couple holds back count as taken, and a table's capacity
  can't drop below seated + held. Guests never see held seats. The table
  section appears to a guest only after they accept for Yaoundé.
- **RSVP:** the guest picks the traditional wedding, the Yaoundé celebrations
  or both; for a couple, who is coming. An individual answers for 1, a couple
  for up to 2 (the database forces these limits); editable until the end of the deadline day (Douala time).
- **Wishes:** written in the RSVP form (optional, 600 characters, no links).
  Each invitation has one wish. Wishes are published straight away (the
  default); the couple can hide any of them in *Livre d'or*. A hidden wish that
  its author rewrites comes back *à valider* rather than reappearing. With
  auto-publish off, every new or edited wish waits for approval.
- **Landing photo originals** (kept for re-framing) are listed in a table only
  the couple can read; guests receive only the cropped images.
- **Gifts of money:** the site never moves money. The guest says which account
  they used (only configured networks are accepted, 5 announcements a day per
  invitation); the couple ticks *Reçu* in *Cadeaux → Dons annoncés*.
