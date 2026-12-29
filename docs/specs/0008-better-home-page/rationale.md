# 0008. Better home page: rationale

## Context

The home page shows four totals, the 5 agents who resolved the most tickets, and the 5 newest tickets. It is the same for everyone. It describes the helpdesk but does not help anyone decide what to do: an agent must look for their own tickets, late tickets are only a number, and unassigned tickets are not shown at all.

Forces that shaped the design:
- **Two jobs.** An agent works on their own tickets. The admin gives tickets out and watches the team.
- **A small system.** One team, a few agents, tens of tickets. Little time to build and review.
- **The data is already there.** Each ticket stores when it was created, when it was resolved and its deadline.
- **The API decides.** What a role may see is a server rule; the screen only follows it.
- **A portfolio project.** The page is the first thing a visitor sees, and its author must be able to explain all of it.

This feature replaces "Quick views" (one click lists on the Tickets page), dropped because the system is too small to need them.

## Options considered

### Option 1: One role aware stats route, plus a chart route

The existing route answers for the signed in user, and a second one returns the days of the chart.

**Pros**: the server applies the role once, for everything; one request fills the top of the page; changing the period reloads only the chart; a chart failure leaves the rest usable.
**Cons**: the answer has a different shape for the admin and for an agent, which types and tests must cover.

### Option 2: Build the page from the existing ticket list

The client calls `GET /api/tickets` several times with filters and counts the results.

**Pros**: almost no server work.
**Cons**: the list cannot sort by deadline or filter late and unassigned tickets, so it needs new parameters anyway; five or more requests per visit; the chart would download every ticket.

### Option 3: Separate routes for the admin and for agents

`/dashboard/me` and `/dashboard/team`, the second one behind `requireRole('admin')`.

**Pros**: each answer has one fixed shape; the role check sits on the route.
**Cons**: the same counts written twice with a different filter; the admin's page needs one more request and one more loading state.

### Drawing the chart: our own bars, or Recharts

**Our own bars**: nothing to install, the design tokens apply directly, every line can be explained. We write the scale, the labels and the tooltip.
**Recharts**: axes, tooltip and animations are ready made. Its full file is about 120 KB compressed (less in a real build), for one chart.

## Rationale

Option 1 fits a page that is the same for both roles except for whose tickets it counts: one filter, chosen once from the session, feeds every query, so there is a single place to get right. Option 2 looks cheaper but moves the rule to the client. Option 3 is cleaner only if the two pages grow apart, and splitting later is easy. The chart has its own route because it is the only part with a parameter.

One chart with two bars per day does not justify a library. Seven designs were compared on a test page with the same numbers before choosing.

**Personal numbers for agents.** The first recommendation was the same team totals for everyone. The engineer questioned it, and the way other helpdesks work supports them: Zendesk's agent home shows the agent's own tickets, Freshdesk and Zoho Desk keep team views for supervisors.

**Late tickets in red, inside the resolved bar.** The engineer asked for a red bar for tickets handled late, which adds quality to quantity. A third bar would count a late ticket twice (once in green, once in red) and gets crowded over 30 days, so red became a part of the resolved bar. The design system keeps red for "act now" and shows a missed deadline in gray; the chart is a deliberate exception, because gray would hide the point.

**No new filter on the Tickets page.** The recommendation was a late checkbox and a "Non assignés" choice, so that every tile could be clicked. The engineer chose to leave that page alone. The two tiles stay plain numbers, and the urgent list already gives direct access to the 5 most urgent tickets.

**Counting days in TypeScript.** Grouping in SQL is the usual choice for large tables. Here a few dozen rows are read, a pure function is easy to test at the limits of a day, and it avoids a known local problem: with a database set to Moroccan time, stored dates are off by one hour in SQL and right only when read through Prisma.

Decided with the engineer: replace quick views; one layout with a list per role; the four admin tiles and three agent tiles; 5 urgent tickets; workload with active and late tickets, for the admin only and never sent to agents; no replacement block for agents; the chart with a 7 or 30 day choice, own tickets for an agent; the split bar; Morocco time; a reopened ticket is not counted; no change to the Tickets page.

Decided without a question (runner up in brackets):
- `team` is absent for an agent (sent as `null`: one more way to leak it by mistake).
- Workload sorted by most active tickets first (by name: harder to see who is overloaded).
- Every agent is listed, also with 0 tickets (only those with tickets: this hides the ones who are free).
- The urgent list comes with the stats (its own route: a second loading state for five rows).
- The period lives in the URL, like the list filters (component state: lost on reload).
- An agent's chart follows the agent assigned now (who resolved it, from the history: more exact, but a heavier query for a rare case).
- `total` and `topAgents` are removed from the API (kept unused: our client is the only caller).
