# 0007. Categories: rationale

## Context

A ticket has a status and a priority, but nothing says what kind of problem it is. To find every printer problem, staff must guess the words used in the titles. Later reports by category have nothing to count.

Forces that shaped the design:
- **Data people can trust.** A category nobody really chose makes the filter and the reports wrong without anyone noticing.
- **A small, stable list.** One support team sorts its own tickets. Nobody has asked to change the list often.
- **Tickets already exist**, locally and on Neon. A required column needs a value for each of them.
- **Little build and review time.** The feature should stay a thin slice.
- **Existing conventions.** Status and priority are Postgres enums with French labels in the client. List filters live in the URL. Every ticket edit goes through one form, one permission rule and one history entry.

## Options considered

### Option 1: A Postgres enum column on `tickets`

One required column whose type lists the six values, like `status` and `priority`.

**Pros**: one column, no join; the database refuses unknown values; Prisma and TypeScript know the list, so a missing label does not compile; readable URLs (`?category=network`).
**Cons**: a new category needs a migration and a deploy; Postgres cannot remove a value from an enum.

### Option 2: A `categories` table without an admin page

Rows filled by a migration, and `tickets.category_id` pointing to them.

**Pros**: renaming or adding a category is a simple SQL statement; an admin page could come later without changing `tickets`.
**Cons**: a join, a route and a request only to fill two dropdowns; ids in the URL; flexibility nobody can use until there is a page.

### Option 3: A `categories` table with an admin page

The admin adds, renames and removes categories in the app.

**Pros**: the team adapts the list without a developer.
**Cons**: several times the work: routes, permissions, a page, tests, and rules for removing a category that tickets still use.

### Option 4: Free text tags

Staff type any words, several per ticket.

**Pros**: nothing to decide in advance; covers every case.
**Cons**: "réseau", "Reseau" and "network" become three tags, so filters and reports cannot be trusted.

## Rationale

Option 1 fits a short list that rarely changes, and the code already has the full path for it: `priority` goes from an enum through the form, the filter, the URL and the history. The category follows the same path, so there is little new to learn or review. Option 2 pays for a flexibility no screen offers. Option 3 is right for a product used by many teams, and moving to it later is a known step: create the table, fill it from the enum, switch the column. Option 4 fails the first force.

**Required, with no default.** `priority` defaults to Moyenne because that is a reasonable guess for most tickets. No category is a reasonable guess, so a default would only hide a forgotten choice. The form, the API and the database all refuse a missing category.

**Guessing for old tickets.** The recommendation was to set them all to "Autre". The engineer chose to guess from the title, so that old tickets are useful in the filter from the first day. The rules were tried with a read only query on the ten local demo tickets, and all ten got the expected category. The order of the rules matters: "Imprimante réseau hors ligne" matches both hardware and network, and the broken thing is the printer. The accepted cost is that a guess cannot be told apart from a real choice.

**Its own column.** The recommendation was a small line under the title, to save width. The engineer chose a column, which is easier to scan from top to bottom. The table already scrolls sideways inside its frame when space is short.

Decided with the engineer: keep the feature; six categories, with "Compte et accès" and "Autre"; required, nothing preselected; same edit rule as the other fields; a dropdown in the form; guess from the title only; no history entry for a guess; the column on both tables, before "Statut"; the category in the line under the title; one category at a time in the filter; search unchanged; nothing on the dashboard; 400 when it is missing; no example of a corrected category in the demo data.

Decided without a question (runner up in brackets):
- English values with French labels in the client, as for status and priority (French values: accents and spaces in the code and URLs).
- An index on `category`, like the other filtered columns (no index: the table is small enough today, but this would be the only filter without one).
- `CATEGORIES` comes from the label map (a list written by hand in each file, as for priorities: six values are easier to forget).
- The migration also accepts `reseau` and `ecran` without the accent (accents only: people often skip them when typing).
- Plain text for the category, no colour (a badge: colours already mean status, priority and lateness).
- The category filter comes before the priority filter (after the agent: kind of problem first follows the order of the columns).
- An unknown value in the page URL is ignored, but the API answers 400 (same behaviour as the other filters).
