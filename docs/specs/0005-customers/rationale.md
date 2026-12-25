# 0005. Customers: rationale

## Context

HelpDeskPro records requests on behalf of customers, but the database only knows staff: a ticket says who created it and who works it, never who asked. Agents handle all contact by phone and email; customers never sign in, and a customer portal stays out of scope.

Forces that shaped the design:
- **B2B reality.** Several people from the same client company call in. Grouping, renaming and future reports (SLA by company) need each company stored once.
- **Speed at intake.** The requester is chosen while the customer is on the phone, so finding or creating them must happen inside the ticket form, with the keyboard, without losing what was typed.
- **Little build and review time.** The feature is an addition to a demo, so every screen and rule must earn its place.
- **Existing conventions.** Business rules live in the API and are backed by database constraints (CHECKs, FK RESTRICT); the client uses native `<dialog>` and no UI library; tests follow spec 0001; the hosted database (spec 0003) can be rebuilt from the seed.

## Options considered

### Option 1: Customer and company records, the company typed by name

`customers` and `companies` tables, a required `tickets.requester_id`; the company is a plain text field with suggestions, resolved to a record by the server.

**Pros**: clean data (one company record, one customer per email); customer history and company grouping come from simple joins; no company screens to build.
**Cons**: two tables and a find or create rule; a typo creates a company until the customer is fixed (then it is cleaned up).

### Option 2: Customer records, company as a text column

Only a `customers` table with a `company` text column.

**Pros**: one table, no company rule at all.
**Cons**: "Atlas Logistique", "atlas logistique" and "Atlas" become three companies; renaming means editing every customer; reports need a data cleanup first.

### Option 3: Requester fields on the ticket

`requester_name`, `requester_email`, `requester_phone` columns on `tickets`, no customer entity.

**Pros**: no new table, no picker, the fastest build.
**Cons**: no customer page or history (tickets are only linked by matching strings); the same person is retyped on every ticket and drifts; contradicts the scope ("a customer page lists all their tickets").

### Option 4: Customers as users with a `customer` role

Store customers in `users` with a new role, ready for a future portal.

**Pros**: one table for every person; a portal later would only add login.
**Cons**: `users` requires a password hash and a unique email, which a phone only caller lacks; every staff query (assignees, top agents, login) must now exclude customers; it builds for a portal that is deferred.

## Rationale

Option 1 is the only one that keeps companies clean for the B2B case without adding screens: typing the company by name gives the user a text field and the database a real record. Option 3 fails the scope's core promise (a customer page with history), and Option 4 pays now for a portal that is explicitly out of scope while polluting every staff query. The engineer weighed Option 2 for its simplicity and chose Option 1 after the duplicate spelling and company rename cases.

Existing tickets get no placeholder customer: the engineer chose to reseed every database, since all of them hold demo data only. That keeps the migration a plain NOT NULL column, at the cost of a one time reset (see Consequences in `index.md`).

Customer ownership (a "dedicated agent") was discussed and dropped: support tools assign tickets, not customers, and ownership would not prevent concurrent edits anyway. Editing stays open to all staff, like the role based permissions of mainstream helpdesks, so whoever takes a call can update the contact details.

Decided with the engineer: company record typed by name; Clients list page; requester changeable in the edit form; delete only without tickets, admin only; name plus email or phone (the Freshdesk and Zendesk rule for phone and email support); email unique when present, case ignored; light phone check stored as typed; no notes field; company name only, removed when empty; reseed instead of backfill; Downshift picker with a "Créer" dialog; native `<datalist>` for the company; "Demandeur" column and requester search on the Tickets page; requester card on the ticket page; customer tickets through the paged ticket list API; Clients sorted A to Z; picker starts at the first character; all staff edit; last save wins; delete button disabled with the reason.

Decided without a question (runner up in brackets):
- Company names are unique through a `citext` column (text compared ignoring case) with a normal `@unique`, which Prisma models (a hand written unique index on `lower(name)`: Prisma cannot model an expression index, so a later `migrate dev` would try to drop it).
- No trigram indexes on `customers` or `companies`: their searches `OR` across columns that include unindexed ones (phone, the joined company), so Postgres would scan anyway, and the tables hold tens of rows (trigram indexes on every searched column: more migration SQL for no measured need).
- Client URLs are `/customers` and `/customers/:id`, labelled "Clients", matching the English `/tickets` (French URLs: a mix of languages in routes).
- One `CustomerForm` dialog serves create and edit everywhere (separate forms: the same rules twice).
- The picker asks for 8 results, enough for a short list on screen (10: the list gets taller than the sheet's fields).
- After "Nouveau client" on the Clients page the app opens the new customer's page (stay on the list: the new row may land on another page because of the A to Z sort).
- Prisma errors are mapped in the customers and tickets services, where the meaning is known (a global mapping in `errorHandler`: one `P2002` can mean different things per table).
- Seed emails use `.example` (reserved, never delivered) and phones are fictional (realistic `.ma` domains: could belong to real companies).
- No Agent Skill for Downshift: the engineer declined the search (one small hook).
