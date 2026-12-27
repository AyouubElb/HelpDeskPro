# 0006. Activity history: rationale

## Context

A ticket shows only its current state. When a priority, an agent or a description changes, the old value is gone, and nobody can tell who changed it or when. The description matters most: it is what the customer reported, and staff can rewrite it.

Forces that shaped the design:
- **Trust.** A history with missing or false lines is worse than none, so an entry must be saved together with the change it describes.
- **Values that disappear.** A customer can be renamed, or deleted once they have no ticket left. A line that points to them must stay readable.
- **Later features.** The waiting status, categories and auto close will log here too, so a new field should cost little.
- **Little build and review time.** This is a demo with few users at the same time; a rule must earn its complexity.
- **Existing conventions.** Business rules live in the API services and database constraints back them. Ticket writes go through `guardedWrite`. Comments already set the pattern for a list that belongs to a ticket.

## Options considered

### Option 1: One table of entries with a JSON list of changes, written by the ticket service

One row per action; a `jsonb` column holds the `{ field, from, to }` list. The service that makes the change also writes the entry.

**Pros**: one insert and one simple read; one save is one row; a new field needs no migration; the service knows the user and the intent (assigned, reopened).
**Cons**: the database cannot check the content of the list; reports by field need JSON queries; a future write that forgets to log is only caught by a test or a review.

### Option 2: Entries plus a second table, one row per changed field

`ticket_activities` and `ticket_activity_changes`, with old and new values as text.

**Pros**: classic relational shape; counting changes by field is plain SQL.
**Cons**: two tables and a join on each read; dates, people and text all squeezed into text columns, so the types are not checked either.

### Option 3: Database triggers

A Postgres trigger on `tickets` records every update.

**Pros**: no code path can forget to log, not even a manual SQL update.
**Cons**: the trigger knows neither the signed in user nor the intent, unless each request passes them to the database; the logic would live in SQL that Prisma does not model, away from every other rule.

### Option 4: A copy of the whole ticket at each change

Store the full ticket after each change and compare two copies on read.

**Pros**: trivial to write; any past state can be rebuilt.
**Cons**: stores the full description on every status change; the comparison moves to the read side; paging needs the neighbour of each row.

## Rationale

Option 1 fits how the app already works. The service holds the user, the rules and the old values at the moment of the change, so writing the entry there is a few lines inside one transaction. Option 3 is the safest against forgetting, but it loses who did it and why, which is the point of the feature. Option 2 pays for reports nobody asked for: they can come later from the JSON, at this size, with an ordinary query.

**Transaction yes, lock no.** The engineer asked for the change and its entry to be stored all at once, and dropped the row lock (`SELECT … FOR UPDATE`, which makes a second save wait for the first) as too complex for a demo with few simultaneous users. The cost is narrow: a stale "before" value on a title, description, priority, deadline or requester, when two edits land within milliseconds. Status and agent stay exact, because the write already repeats them in its WHERE; making two WHERE clauses strict closes the last gaps at the price of one line each. If the app ever has many simultaneous editors, the lock can replace the double check of `guardedWrite`.

**Keeping the description text.** Other tools differ: Jira and GitLab appear to keep the old text, and Freshdesk users ask for it. The title already needs an old and a new value, so the description uses the same path, and leaving it out would be the special case. A word by word comparison was left out.

Decided with the engineer: one entry per save; description text kept and folded; comments stay out of the timeline; a creation entry for existing tickets, no reset; side effects in the same entry; newest first; changes in JSON; people stored with id and name; author required for now; history deleted with its ticket; its own route; numbered pages of 10; loaded when the tab opens; tab and page in the URL; a sentence plus the "old → new" lines; one transaction; no lock; nothing written when nothing changed; seeded demo history.

Decided without a question (runner up in brackets):
- A `type` column beside `changes`: removing an agent can also move the status, and the sentence needs to know which one was the action (guess it from the fields: ambiguous).
- The creation entry lists no values: the first later change of a field holds its original value (copy every starting value: more to show, nothing new).
- The author is a link to `users`, not a copied name: a user with entries cannot be deleted, and comments work the same way (copy the name: two rules for authors).
- The author's required link and the CHECK on `changes` live in the database, like the other ticket rules (service only: one forgotten call would go unnoticed).
- The comments panel stays mounted while hidden, so that switching tabs does not lose a typed comment (unmount it: simpler, but loses text).
- `gen_random_uuid()` for the entries written by the migration: it exists in every supported Postgres version, and each old ticket gets a single entry, so its order does not matter (uuid v7: needs Postgres 18).
- `useListParams` for the tab and page, as on the customer page (a new hook: the same code twice).
- The delete confirmation text does not mention the history (add it: every ticket has one, so the sentence would always say the same thing).
