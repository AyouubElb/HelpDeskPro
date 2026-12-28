import { expect, it } from 'vitest';
import { prisma } from '../../lib/prisma.js';
import { createCustomer, createUser } from '../../test/factories.js';
import { loginAs } from '../../test/http.js';

it('deletes a company when its last two customers leave at the same moment', async () => {
  const client = await loginAs(await createUser({ role: 'admin' }));

  // Several rounds: a single one can get lucky and miss the overlap.
  for (let round = 0; round < 5; round++) {
    const first = await createCustomer({ company: 'Atlas' });
    const second = await createCustomer({ company: 'Atlas' });

    const results = await Promise.all([
      client.delete(`/api/customers/${first.id}`),
      client.delete(`/api/customers/${second.id}`),
    ]);

    expect(results.map((res) => res.status)).toEqual([204, 204]);
    expect(await prisma.company.count()).toBe(0);
  }
});

it('lets two customers swap companies at the same moment', async () => {
  const client = await loginAs(await createUser());
  const karim = await createCustomer({ name: 'Karim', company: 'Atlas' });
  const omar = await createCustomer({ name: 'Omar', company: 'Riad' });

  const results = await Promise.all([
    client.put(`/api/customers/${karim.id}`).send({ name: 'Karim', email: karim.email, company: 'Riad' }),
    client.put(`/api/customers/${omar.id}`).send({ name: 'Omar', email: omar.email, company: 'Atlas' }),
  ]);

  expect(results.map((res) => res.status)).toEqual([200, 200]);
});

it('creates one customer when the same email is sent twice at the same moment', async () => {
  const client = await loginAs(await createUser());

  for (let round = 0; round < 5; round++) {
    const email = `karim.${round}@atlas.example`;

    const results = await Promise.all([
      client.post('/api/customers').send({ name: 'Karim', email }),
      client.post('/api/customers').send({ name: 'Karim', email: email.toUpperCase() }),
    ]);

    expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
    expect(results.find((res) => res.status === 409)?.body).toMatchObject({ error: { code: 'CUSTOMER_EMAIL_TAKEN' } });
    expect(await prisma.customer.count({ where: { email } })).toBe(1);
  }
});

it('refuses either the ticket or the delete when both reach the same customer at the same moment', async () => {
  const client = await loginAs(await createUser({ role: 'admin' }));

  for (let round = 0; round < 5; round++) {
    const customer = await createCustomer();

    const [ticket, removal] = await Promise.all([
      client.post('/api/tickets').send({
        title: 'Imprimante en panne',
        description: 'Le client ne peut plus imprimer ses factures.',
        category: 'hardware',
        requesterId: customer.id,
      }),
      client.delete(`/api/customers/${customer.id}`),
    ]);

    const outcome = [ticket.status, removal.status];
    expect([
      [201, 409],
      [400, 204],
    ]).toContainEqual(outcome);
    const refused = ticket.status === 400 ? ticket : removal;
    expect(refused.body).toMatchObject({
      error: { code: ticket.status === 400 ? 'INVALID_REQUESTER' : 'CUSTOMER_HAS_TICKETS' },
    });
    const kept = ticket.status === 201 ? 1 : 0;
    expect(await prisma.customer.count({ where: { id: customer.id } })).toBe(kept);
    expect(await prisma.ticket.count({ where: { requesterId: customer.id } })).toBe(kept);
  }
});
