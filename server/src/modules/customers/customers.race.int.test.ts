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
