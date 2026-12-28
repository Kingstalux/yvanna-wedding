# Workflows

How the four flows with real consequences work, end to end: replies, seating, gift reservations, and fabric orders with payment verification. Each one goes through a database function or trigger, so the browser only asks and the database decides.

## RSVP

```mermaid
sequenceDiagram
  participant G as Guest
  participant F as submit_rsvp()
  participant R as rsvps
  participant T as rsvps_after_change (trigger)
  G->>F: token, attending, occasions, who is coming, optional wish
  F->>F: valid token? replies open? at least one ceremony? party size?
  F->>R: upsert the one reply of this invitation
  R->>T: after insert/update
  T->>T: take the seating lock
  alt declined, or not coming to Yaoundé
    T->>T: clear table_id (the seats are freed)
  else accepted for Yaoundé
    T->>T: keep the table if the party fits, else seat at the fullest table with room
  end
  F->>F: create, update or remove the wish sent with the reply
  F-->>G: the saved reply + the table name (if any)
```

- **Who can answer:** only the holder of a valid, non-removed link (`private.guest_for_token`).
- **When:** until the end of the deadline day, Cameroon time (`Africa/Douala`), unless the couple closes replies early. After that, `rsvp_closed`.
- **What:** the guest chooses the traditional wedding, the Yaoundé celebrations or both. Accepting with neither is refused (`occasion_required`).
- **How many:** an individual answers for 1; a couple says which of the two is coming (at least one). The database computes the count, so a guest can't claim more places than invited.
- **One reply per invitation:** the primary key on `rsvps.guest_id` plus an upsert. Changing the reply updates the same row.
- **Wish:** an optional message (2–600 characters, no links) travels with the reply. There's one per invitation (a partial unique index). It's published at once or held for approval, depending on the couple's setting. A hidden wish that's rewritten goes back for approval.
- **What the guest sees afterwards:** their reply summary, and their table's name, only if they accepted for Yaoundé. They never see who else sits at their table.

## Seating (the Yaoundé reception)

- **Capacity is checked by a trigger** on every change to a guest's table, places, kind or removal. Over-capacity raises `table_full`, which the studio shows as a translated message.
- **Seats taken:**
  - an unanswered invitation reserves its places: 1, or 2 for a couple;
  - an accepted one takes the confirmed number;
  - a declined one takes none.
  - Seats held back by the couple count as taken but are never assigned automatically.
- **The couple can choose a table when adding a guest.** The studio only offers tables with room for the whole invitation: a couple never sees a table with 1 seat left. The guest still sees the table only after accepting.
- **Automatic seating:** `seat_waiting()` places accepted guests without a table, earliest replies first, at the fullest table that still fits their party.
- **Removing an invitation** frees its seats. Permanently deleting it (`purge_guest`) works only on an invitation that's already been removed.

## Gift reservations

```mermaid
sequenceDiagram
  participant G as Guest
  participant F as reserve_gift()
  participant GR as gift_reservations (PK gift_id + guest_id)
  participant L as get_registry()
  G->>F: token, gift id
  F->>F: valid token? gift list shown? gift available?
  F->>GR: insert ... on conflict do nothing
  G->>L: token
  L-->>G: gifts + how many guests reserved each + which ones are mine
```

- **Shared by design:** any number of guests may reserve the same gift, and a guest may reserve as many gifts as they like. The couple chose this.
- **No double reservations:** the composite primary key `(gift_id, guest_id)`. A double tap, or two tabs at once, leaves one row, and concurrent inserts are safe without locks.
- **Privacy:** guests see a count per gift, never names. Who reserved what is visible only in the studio. Reservations from removed invitations stop counting.
- **Cancelling:** `cancel_gift_reservation` deletes only the caller's own row.
- **Money gifts:** the site never moves money. A guest uses `announce_donation` to tell the couple which of the configured Mobile Money networks they used, with an optional amount and message. It's limited to 5 a day per invitation, and only configured networks are accepted. The couple ticks *received* in the studio. Guests can't read anyone's notices.

## Fabric orders and payment verification

```mermaid
sequenceDiagram
  participant G as Guest
  participant O as create_rapa_order()
  participant S as Storage: rapa-proofs (private)
  participant P as attach_rapa_proof()
  participant C as Couple (studio)
  participant DB as rapa_orders
  G->>O: token, name, phone, quantity, options, number paid to, reference
  O->>O: orders open? configured number? options valid? under 10 a day?
  O->>DB: insert, total = configured price x quantity, status = pending
  O-->>G: order + a one-time proof key (valid 2 hours)
  G->>S: upload proof_key/proof.jpg (policy: one file, pending order, under 2 h)
  G->>P: token, order id, file path
  P->>DB: lock the order, check it's theirs and still pending, link the file
  C->>DB: list pending orders (RLS: admins only)
  C->>S: open the proof through a 5-minute signed URL
  C->>DB: set status verified or rejected (+ note)
  DB->>DB: trigger stamps verified_by and verified_at
  G->>G: their order now shows "Payment confirmed" or "not received"
```

- **Pay first, then order:** guests pay one of the couple's two Mobile Money accounts outside the site, then record the order with the number they paid to and an optional transaction reference.
- **The server sets the money:** the unit price is copied from settings and the total is computed in the function. Nothing the browser sends can change either.
- **Never paid automatically:** every order starts as `pending`. Only the couple can change the status, because guests have no table access. The `stamp_rapa_review` trigger records who changed it and when, and clears that stamp if the order is put back to pending.
- **The proof file:**
  - stored in a private bucket under a random per-order key;
  - one file per order, JPEG, PNG, WebP or PDF up to 8 MB, within 2 hours of ordering, and only while the order is pending;
  - once attached, it can't be replaced, and guests can never read or list proofs.
- **The couple's side:**
  - a review queue filtered by status, with each order's details and its proof;
  - verify or reject, with an optional note;
  - a WhatsApp message prepared in the guest's language. It opens in WhatsApp for the couple to send; nothing is sent automatically.
  - totals of units ordered, paid and verified, and an Excel export.
- **Options:** if the couple defines option groups (sizes, for example), each order must pick exactly one choice per group, and nothing else.
