# Database and access control

PostgreSQL (Supabase) holds the data and the rules. The schema has 16 tables, all with Row Level Security. Guests reach them only through token-checked functions, and the couple through RLS policies that call `is_admin()`.

The source of truth is [`supabase/migrations`](../supabase/migrations), which is forward-only: a change is always a new file. The rules are tested in [`supabase/tests/database.test.sql`](../supabase/tests/database.test.sql).

## Relationships

```mermaid
erDiagram
  GUESTS ||--o| RSVPS : "replies (one per invitation)"
  TABLES |o--o{ GUESTS : "seats"
  GUESTS ||--o{ WISHES : "writes"
  GUESTS ||--o{ GIFT_RESERVATIONS : "reserves"
  REGISTRY_GIFTS ||--o{ GIFT_RESERVATIONS : "is reserved in"
  GIFT_CATEGORIES |o--o{ REGISTRY_GIFTS : "groups"
  GUESTS |o--o{ RAPA_ORDERS : "orders fabric"
  GUESTS |o--o{ GIFT_DONATIONS : "announces"
  AUTH_USERS ||--o| ADMINS : "is allowed in the studio"
  AUTH_USERS |o--o{ RAPA_ORDERS : "verified_by"

  GUESTS {
    uuid id PK
    text token UK "16 random characters"
    text kind "individual | couple"
    text name
    text partner_name "couple only"
    int max_attendees "1, or 2 for a couple"
    uuid table_id FK
    timestamptz deleted_at "soft delete"
  }
  RSVPS {
    uuid guest_id PK,FK
    bool attending
    int attendees
    bool attend_traditional
    bool attend_yaounde
  }
  TABLES {
    uuid id PK
    text name UK
    int capacity
    int held_seats "kept back by the couple"
  }
  GIFT_RESERVATIONS {
    uuid gift_id PK,FK
    uuid guest_id PK,FK
  }
  RAPA_ORDERS {
    uuid id PK
    uuid guest_id FK
    int quantity
    int unit_price "copied from settings"
    int total "computed by the server"
    text status "pending | verified | rejected"
    uuid proof_key "names the proof file"
    text proof_path
  }
  WISHES {
    uuid id PK
    uuid guest_id FK
    text message "600 characters max, no links"
    text status "pending | approved | hidden"
    text source "book | rsvp"
  }
```

**Tables with no relationships:**
- `settings`, one row holding names, dates, texts, prices, the payment accounts, and which sections are shown;
- `events` (the programme), `story_chapters`, `gallery_photos`;
- `photo_sources`, the originals of re-framed photos, readable only by the couple.

**What a deleted invitation takes with it:**

| When an invitation is… | Effect |
| --- | --- |
| **Removed** (soft delete: `deleted_at` set) | The link stops working at once. The table seat is freed, and the reservations and wishes no longer count or show. Everything can be restored. |
| **Deleted permanently** (`purge_guest`, only for an already removed invitation) | Its reply, wishes and gift reservations are deleted (`on delete cascade`). Fabric orders and announced money gifts are kept with `guest_id` set to null, so the payment records survive. |

## Access control

### Roles

| Who | Database role | What they can touch |
| --- | --- | --- |
| Anyone with the site's JavaScript | `anon` | No table at all (`revoke all … from anon`). Only the guest functions below, which do nothing without a valid token. |
| A guest | `anon` + their token | Their own invitation, through those functions only. |
| A signed-in account | `authenticated` | Nothing, unless it's in `admins`. Sign-ups are disabled, so accounts are created by hand. |
| The couple | `authenticated` + a row in `admins` | Every table, through RLS, and the studio functions. |

### Row Level Security

```sql
create function public.is_admin() returns boolean ... security definer as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
```

| Table(s) | Policy |
| --- | --- |
| `settings` | The couple can select and update (it's a single row; no inserts or deletes). |
| `guests`, `rsvps`, `tables`, `events`, `story_chapters`, `gallery_photos`, `gift_categories`, `registry_gifts`, `gift_reservations`, `wishes`, `rapa_orders`, `gift_donations`, `photo_sources` | The couple can do everything: `using (is_admin()) with check (is_admin())`. |
| `admins` | An account can read its own row, to know whether it's an admin. Rows are added in the SQL editor, never from the app. |
| `guest_list` (view) | `security_invoker`, so the caller's RLS applies. Read-only for the couple; anon is revoked. |

### Function grants

Grants are explicit, so behaviour doesn't depend on a project's default privileges ([`20261219000001_api_grants.sql`](../supabase/migrations/20261219000001_api_grants.sql)).

| Group | Functions | Granted to | Guard |
| --- | --- | --- | --- |
| Guest | `get_invitation`, `submit_rsvp`, `get_registry`, `reserve_gift`, `cancel_gift_reservation`, `announce_donation`, `create_rapa_order`, `attach_rapa_proof` | `anon`, `authenticated` | `private.guest_for_token()`: an unknown or removed token gets nothing. Each function touches only that guest's rows and validates its own input. |
| Studio | `assign_table`, `seat_waiting`, `import_guests`, `mark_invite_sent`, `regenerate_token`, `restore_guest`, `purge_guest`, `dashboard_stats` | `authenticated` only | `private.require_admin()` runs first, or raises `not_authorized`. |

All of them are `security definer` with `set search_path = ''`, so a caller can't redirect them to look-alike objects. The older guest-book form (`post_wish`, `delete_own_wish`) and `set_language` remain in the schema, but execution is revoked: wishes now come with the reply.

### Storage

| Bucket | Read | Write |
| --- | --- | --- |
| `media` (public): photos, music, the fabric picture | Anyone, by exact address (file names are random) | The couple only: list, upload, replace, delete |
| `rapa-proofs` (private): payment screenshots | The couple only, through 5-minute signed URLs | A guest may upload **one** file named `<proof_key>/proof.<ext>`, only while that order is pending, has no proof yet and is less than 2 hours old. Allowed types: JPEG, PNG, WebP or PDF, up to 8 MB. Guests can never read, list or replace anything there. |

## Rules enforced by the database

| Rule | Where |
| --- | --- |
| A table can't hold more than its capacity, counting held seats; checked on every change of table, places, kind or removal | `guests_check_table` trigger, under an advisory lock |
| An unanswered invitation reserves its places (1, or 2 for a couple); a declined one, or one not coming to Yaoundé, takes none and loses its table | `private.seats_of`, `rsvps_after_change` trigger |
| A couple is always 2 places; an individual has no partner fields | `guests_normalize` trigger |
| One reply per invitation; accepting requires at least one ceremony | primary key on `rsvps.guest_id`, `rsvps_occasion_required` check |
| Order total = configured price × quantity; the payment number must be one of the configured accounts; status starts as `pending` | `create_rapa_order` |
| Only the couple changes an order's status; who and when are recorded | RLS, and the `stamp_rapa_review` trigger |
| One wish per invitation, sent with the reply: 2–600 characters, no links; other free text has length limits | `submit_rsvp`, a partial unique index, `check` constraints |
| Rate limits per invitation: 10 fabric orders a day, 5 money-gift notices a day | `create_rapa_order`, `announce_donation` |

## Migrations

| File | Purpose |
| --- | --- |
| `…14000001_schema` | Tables, helpers, integrity triggers; RLS switched on everywhere |
| `…14000002_security` | `is_admin`, `require_admin`, all RLS policies, anon revoked |
| `…14000003_guest_functions` | The token-checked guest API |
| `…14000004_admin_functions` | Studio functions (import, seating, links, stats) |
| `…14000005_storage` | Buckets and storage policies |
| `…14000006_initial_content` | The wedding's starting content |
| `…15000001_shared_gifts` | Many guests may reserve the same gift; guests see counts only |
| `…16000001_invitation_v2` | Couple invitations, replies per ceremony, money-gift notices; existing replies back-filled |
| `…17000001_round3` | 1 or 2 places, held seats, instant wishes, colour swatches, photo originals |
| `…18000001_round4` | Dress code per day, introduction photos |
| `…19000001_api_grants` | Explicit API privileges |
| `…20000001_no_tablemates_dress_choice` | Guests see their table's name only; dress code as a free choice |
| `…21000001_table_on_invite_purge` | Capacity check on change of kind; `purge_guest` |
| `…22000001_pagne_wording` | Fabric wording in the default texts, only where still unedited |

## Testing the rules

- `npm run test:db` runs 65 pgTAP tests inside a rolled-back transaction. They cover capacity, held seats, replies, deadlines, orders, proofs, wishes, tablemate privacy and permanent delete.
- `npm run check:rls` uses only the public key:
  - acting as a stranger, it tries to read every table, call every studio function, mark an order paid, approve a wish, make itself an admin, and list or upload files;
  - acting as test guests, it checks that the invitation exposes no tokens, phone numbers or held seats, that guests can't change an order's status or price, and that the gift list shows counts only;
  - it exits non-zero if anything leaks.
  - `check:rls:prod` runs the read-only stranger checks against production.
