import request, { type Response } from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import type { TicketStatus, User } from '../../generated/prisma/client.js';
import { createTicket, createUser } from '../../test/factories.js';
import { loginAs } from '../../test/http.js';
import { DAY_MS, type ChartDay } from './chart.js';

const HOUR_MS = 60 * 60 * 1000;
const hoursFromNow = (hours: number) => new Date(Date.now() + hours * HOUR_MS);
const lastWeek = () => new Date(Date.now() - 7 * DAY_MS);

interface TicketData {
  assignedTo: User | null;
  status?: TicketStatus;
  dueIn?: number;
}

const addTicket = ({ assignedTo, status = 'open', dueIn = 24 }: TicketData) =>
  createTicket({ assignedTo, status, createdAt: lastWeek(), dueAt: hoursFromNow(dueIn) });

describe('GET /api/dashboard/stats', () => {
  async function createTeam() {
    const [admin, sara, youssef] = await Promise.all([
      createUser({ role: 'admin' }),
      createUser({ name: 'Sara' }),
      createUser({ name: 'Youssef' }),
    ]);
    await Promise.all([
      addTicket({ assignedTo: null }),
      addTicket({ assignedTo: null, dueIn: -1 }),
      addTicket({ assignedTo: youssef }),
      addTicket({ assignedTo: youssef, status: 'in_progress', dueIn: -1 }),
      addTicket({ assignedTo: youssef, status: 'resolved', dueIn: -1 }),
      addTicket({ assignedTo: sara, status: 'in_progress' }),
      addTicket({ assignedTo: sara, status: 'closed', dueIn: -1 }),
    ]);
    return { admin, sara, youssef };
  }

  it('counts the tickets of the whole team for the admin', async () => {
    const { admin, sara, youssef } = await createTeam();

    const res = await (await loginAs(admin)).get('/api/dashboard/stats');

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({
      open: 3,
      inProgress: 2,
      overdue: 2,
      urgent: expect.any(Array) as unknown,
      team: {
        unassigned: 2,
        workload: [
          { id: youssef.id, name: 'Youssef', active: 2, overdue: 1 },
          { id: sara.id, name: 'Sara', active: 1, overdue: 0 },
        ],
      },
    });
  });

  it('counts only their own tickets for an agent, and never sends the team', async () => {
    const { sara, youssef } = await createTeam();

    const res = await (await loginAs(youssef)).get(`/api/dashboard/stats?role=admin&assignedTo=${sara.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ open: 1, inProgress: 1, overdue: 1, urgent: expect.any(Array) as unknown });
  });

  it('lists the 5 closest deadlines, late ones first, without the finished tickets', async () => {
    const [admin, agent] = await Promise.all([createUser({ role: 'admin' }), createUser({ role: 'agent' })]);
    await addTicket({ assignedTo: null, dueIn: 50 });
    const fifth = await addTicket({ assignedTo: agent, dueIn: 40 });
    const first = await addTicket({ assignedTo: agent, status: 'in_progress', dueIn: -20 });
    const third = await addTicket({ assignedTo: null, dueIn: 1 });
    const second = await addTicket({ assignedTo: null, dueIn: -10 });
    const fourth = await addTicket({ assignedTo: null, dueIn: 30 });
    await addTicket({ assignedTo: agent, status: 'resolved', dueIn: -30 });
    await addTicket({ assignedTo: agent, status: 'closed', dueIn: -30 });

    const res = await (await loginAs(admin)).get('/api/dashboard/stats');

    const { urgent } = res.body as { urgent: { id: string }[] };
    expect(urgent.map(({ id }) => id)).toStrictEqual([first, second, third, fourth, fifth].map(({ id }) => id));
    expect(urgent[0]).toStrictEqual({
      id: first.id,
      title: first.title,
      status: 'in_progress',
      priority: first.priority,
      dueAt: first.dueAt.toISOString(),
      slaStatus: 'overdue',
      assignedTo: { id: agent.id, name: agent.name },
    });
    expect(urgent[2]).toMatchObject({ slaStatus: 'on_track', assignedTo: null });
  });

  it('lists only their own urgent tickets for an agent', async () => {
    const [agent, other] = await Promise.all([createUser({ role: 'agent' }), createUser({ role: 'agent' })]);
    const mine = await addTicket({ assignedTo: agent });
    await addTicket({ assignedTo: other, dueIn: -1 });
    await addTicket({ assignedTo: null, dueIn: -1 });

    const res = await (await loginAs(agent)).get('/api/dashboard/stats');

    const { urgent } = res.body as { urgent: { id: string }[] };
    expect(urgent.map(({ id }) => id)).toStrictEqual([mine.id]);
  });

  it('sorts the workload by active tickets, then late ones, then name, down to the agents with none', async () => {
    const [admin, , , late, busy, onTime] = await Promise.all([
      createUser({ role: 'admin' }),
      createUser({ name: 'Zineb' }),
      createUser({ name: 'Adil' }),
      createUser({ name: 'Omar' }),
      createUser({ name: 'Yasmine' }),
      createUser({ name: 'Hiba' }),
    ]);
    await addTicket({ assignedTo: busy });
    await addTicket({ assignedTo: busy });
    await addTicket({ assignedTo: late, dueIn: -1 });
    await addTicket({ assignedTo: onTime });

    const res = await (await loginAs(admin)).get('/api/dashboard/stats');

    const { team } = res.body as { team: { workload: { name: string; active: number; overdue: number }[] } };
    expect(team.workload.map(({ name, active, overdue }) => [name, active, overdue])).toStrictEqual([
      ['Yasmine', 2, 0],
      ['Omar', 1, 1],
      ['Hiba', 1, 0],
      ['Adil', 0, 0],
      ['Zineb', 0, 0],
    ]);
  });

  it('refuses a request without a session', async () => {
    const res = await request(app).get('/api/dashboard/stats');

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });
});

describe('GET /api/dashboard/chart', () => {
  const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

  const totals = (res: Response) => {
    const { data } = res.body as { data: ChartDay[] };
    const sum = (key: 'created' | 'onTime' | 'late') => data.reduce((total, day) => total + day[key], 0);
    return { created: sum('created'), onTime: sum('onTime'), late: sum('late') };
  };

  it('counts every ticket for the admin, and only their own for an agent', async () => {
    const [admin, sara, youssef] = await Promise.all([
      createUser({ role: 'admin' }),
      createUser({ name: 'Sara' }),
      createUser({ name: 'Youssef' }),
    ]);
    const createdAt = daysAgo(3);
    await Promise.all([
      createTicket({ createdAt }),
      createTicket({ createdAt, assignedTo: youssef, status: 'resolved', dueAt: daysAgo(1), resolvedAt: daysAgo(2) }),
      createTicket({ createdAt, assignedTo: sara, status: 'resolved', dueAt: daysAgo(2), resolvedAt: daysAgo(1) }),
      createTicket({ createdAt, assignedTo: sara, status: 'closed', dueAt: daysAgo(2), resolvedAt: daysAgo(1) }),
    ]);

    const forAdmin = await (await loginAs(admin)).get('/api/dashboard/chart');
    const forAgent = await (await loginAs(youssef)).get(`/api/dashboard/chart?role=admin&assignedTo=${sara.id}`);

    expect(totals(forAdmin)).toStrictEqual({ created: 4, onTime: 1, late: 2 });
    expect(totals(forAgent)).toStrictEqual({ created: 1, onTime: 1, late: 0 });
  });

  it.each([
    ['', 7, 1],
    ['?days=7', 7, 1],
    ['?days=30', 30, 2],
  ])('answers "%s" with %i days and the tickets of that period', async (query, length, created) => {
    const agent = await createUser({ role: 'agent' });
    await createTicket({ assignedTo: agent, createdAt: daysAgo(3) });
    await createTicket({ assignedTo: agent, createdAt: daysAgo(20) });
    await createTicket({ assignedTo: agent, createdAt: daysAgo(40) });

    const res = await (await loginAs(agent)).get(`/api/dashboard/chart${query}`);

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({
      data: Array.from({ length }, () => ({
        date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) as unknown,
        created: expect.any(Number) as unknown,
        onTime: expect.any(Number) as unknown,
        late: expect.any(Number) as unknown,
      })),
    });
    expect(totals(res)).toMatchObject({ created });
  });

  it('counts a ticket resolved in the period even when it was created long before', async () => {
    const agent = await createUser({ role: 'agent' });
    await createTicket({ assignedTo: agent, status: 'resolved', createdAt: daysAgo(40), resolvedAt: daysAgo(1) });

    const res = await (await loginAs(agent)).get('/api/dashboard/chart');

    expect(totals(res)).toStrictEqual({ created: 0, onTime: 0, late: 1 });
  });

  it('forgets the resolution of a reopened ticket until it is resolved again', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ assignedTo: agent, status: 'in_progress' });
    const client = await loginAs(agent);
    const resolvedAfter = async (status: TicketStatus) => {
      await client.patch(`/api/tickets/${ticket.id}/status`).send({ status });
      return totals(await client.get('/api/dashboard/chart')).onTime;
    };

    expect(await resolvedAfter('resolved')).toBe(1);
    expect(await resolvedAfter('in_progress')).toBe(0);
    expect(await resolvedAfter('resolved')).toBe(1);
  });

  it.each(['12', '7.5', 'abc', ''])('refuses days=%s', async (days) => {
    const agent = await createUser({ role: 'agent' });

    const res = await (await loginAs(agent)).get(`/api/dashboard/chart?days=${days}`);

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('refuses a request without a session', async () => {
    const res = await request(app).get('/api/dashboard/chart');

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });
});
