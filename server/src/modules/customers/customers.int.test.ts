import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { createCustomer, createTicket, createUser } from '../../test/factories.js';
import { loginAs } from '../../test/http.js';

const names = (body: unknown) => (body as { data: { name: string }[] }).data.map((item) => item.name);

describe('customer and company access', () => {
  it.each(['/api/customers', '/api/companies'])('refuses GET %s without a session', async (path) => {
    const res = await request(app).get(path);

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });
});

describe('POST /api/customers', () => {
  it('trims the values, lowercases the email and keeps the phone as typed', async () => {
    const client = await loginAs(await createUser());

    const res = await client
      .post('/api/customers')
      .send({ name: '  Karim Alami ', email: ' Karim@Atlas.Example ', phone: ' +212 6.12-34 56 ' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      name: 'Karim Alami',
      email: 'karim@atlas.example',
      phone: '+212 6.12-34 56',
      company: null,
      ticketCount: 0,
    });
  });

  it('stores an empty email as no value', async () => {
    const client = await loginAs(await createUser());

    const res = await client.post('/api/customers').send({ name: 'Karim', email: '', phone: '0612345678' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ email: null, phone: '0612345678' });
  });

  it.each([
    ['a one letter name', 'name', { name: 'K' }],
    ['a name over 100 characters', 'name', { name: 'K'.repeat(101) }],
    ['a malformed email', 'email', { email: 'karim@' }],
    ['an email over 254 characters', 'email', { email: `${'k'.repeat(250)}@atlas.example` }],
    ['a phone with letters', 'phone', { phone: '06 12 AB 56' }],
    ['a phone under 6 characters', 'phone', { phone: '06123' }],
    ['a phone over 20 characters', 'phone', { phone: '0'.repeat(21) }],
    ['a one letter company', 'company', { company: 'A' }],
    ['a company over 100 characters', 'company', { company: 'A'.repeat(101) }],
  ])('refuses %s', async (_case, field, change) => {
    const client = await loginAs(await createUser());

    const res = await client
      .post('/api/customers')
      .send({ name: 'Karim', email: 'karim@atlas.example', phone: '0612345678', ...change });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR', details: [{ field }] } });
  });

  it('refuses a customer with neither email nor phone', async () => {
    const client = await loginAs(await createUser());

    const res = await client.post('/api/customers').send({ name: 'Karim', email: ' ', phone: '' });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR', details: [{ field: 'email' }] } });
  });

  it('refuses an email already used, whatever its case', async () => {
    await createCustomer({ email: 'karim@atlas.example' });
    const client = await loginAs(await createUser());

    const res = await client.post('/api/customers').send({ name: 'Karim', email: 'KARIM@atlas.example' });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'CUSTOMER_EMAIL_TAKEN', details: [{ field: 'email' }] } });
  });

  it('links to the existing company whatever the case and keeps its spelling', async () => {
    await createCustomer({ company: 'Atlas Logistique' });
    const client = await loginAs(await createUser());

    const res = await client
      .post('/api/customers')
      .send({ name: 'Karim', phone: '0612345678', company: ' atlas logistique ' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ company: { name: 'Atlas Logistique' } });
    expect(await prisma.company.count()).toBe(1);
  });

  it('creates a company that does not exist yet', async () => {
    const client = await loginAs(await createUser());

    const res = await client.post('/api/customers').send({ name: 'Karim', phone: '0612345678', company: 'Riad Atlas' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ company: { name: 'Riad Atlas' } });
  });
});

describe('PUT /api/customers/:id', () => {
  it('replaces every field, so a missing one is cleared', async () => {
    const customer = await createCustomer({ name: 'Karim', phone: '0612345678', company: 'Atlas' });
    const client = await loginAs(await createUser());

    const res = await client.put(`/api/customers/${customer.id}`).send({ name: 'Omar', email: 'omar@riad.example' });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: customer.id,
      name: 'Omar',
      email: 'omar@riad.example',
      phone: null,
      company: null,
    });
  });

  it('deletes the previous company when nobody is left in it', async () => {
    const customer = await createCustomer({ company: 'Atlsa' });
    const client = await loginAs(await createUser());

    const res = await client
      .put(`/api/customers/${customer.id}`)
      .send({ name: customer.name, email: customer.email, company: 'Atlas' });

    expect(res.body).toMatchObject({ company: { name: 'Atlas' } });
    expect(await prisma.company.findMany({ select: { name: true } })).toEqual([{ name: 'Atlas' }]);
  });

  it('keeps the previous company when another customer is still in it', async () => {
    const customer = await createCustomer({ company: 'Atlas' });
    await createCustomer({ company: 'Atlas' });
    const client = await loginAs(await createUser());

    const res = await client
      .put(`/api/customers/${customer.id}`)
      .send({ name: customer.name, email: customer.email, company: '' });

    expect(res.body).toMatchObject({ company: null });
    expect(await prisma.company.count({ where: { name: 'Atlas' } })).toBe(1);
  });

  it('refuses the email of another customer', async () => {
    await createCustomer({ email: 'karim@atlas.example' });
    const omar = await createCustomer();
    const client = await loginAs(await createUser());

    const res = await client.put(`/api/customers/${omar.id}`).send({ name: 'Omar', email: 'Karim@atlas.example' });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'CUSTOMER_EMAIL_TAKEN' } });
  });

  it('answers 404 for an unknown customer', async () => {
    const client = await loginAs(await createUser());

    const res = await client.put(`/api/customers/${randomUUID()}`).send({ name: 'Omar', phone: '0612345678' });

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});

describe('DELETE /api/customers/:id', () => {
  it('refuses an agent', async () => {
    const customer = await createCustomer();
    const client = await loginAs(await createUser({ role: 'agent' }));

    const res = await client.delete(`/api/customers/${customer.id}`);

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
    expect(await prisma.customer.count()).toBe(1);
  });

  it('lets the admin delete a customer without tickets, and the company left empty', async () => {
    const customer = await createCustomer({ company: 'Atlas' });
    const client = await loginAs(await createUser({ role: 'admin' }));

    const res = await client.delete(`/api/customers/${customer.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.customer.count()).toBe(0);
    expect(await prisma.company.count()).toBe(0);
  });

  it('refuses a customer who has tickets', async () => {
    const customer = await createCustomer();
    await createTicket({ requester: customer });
    const client = await loginAs(await createUser({ role: 'admin' }));

    const res = await client.delete(`/api/customers/${customer.id}`);

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'CUSTOMER_HAS_TICKETS' } });
    expect(await prisma.customer.count()).toBe(1);
  });

  it('answers 404 for an unknown customer', async () => {
    const client = await loginAs(await createUser({ role: 'admin' }));

    const res = await client.delete(`/api/customers/${randomUUID()}`);

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});

describe('GET /api/customers/:id', () => {
  it('returns the customer with their company and ticket count', async () => {
    const customer = await createCustomer({ name: 'Karim', company: 'Atlas' });
    await createTicket({ requester: customer });
    await createTicket({ requester: customer });
    const client = await loginAs(await createUser());

    const res = await client.get(`/api/customers/${customer.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: customer.id, name: 'Karim', company: { name: 'Atlas' }, ticketCount: 2 });
  });

  it('answers 404 for an unknown customer', async () => {
    const client = await loginAs(await createUser());

    const res = await client.get(`/api/customers/${randomUUID()}`);

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});

describe('GET /api/customers', () => {
  it('sorts by name and pages the result', async () => {
    for (const name of ['Omar', 'Amina', 'Karim']) await createCustomer({ name });
    const client = await loginAs(await createUser());

    const first = await client.get('/api/customers').query({ pageSize: 2 });
    const second = await client.get('/api/customers').query({ pageSize: 2, page: 2 });

    expect(names(first.body)).toEqual(['Amina', 'Karim']);
    expect(names(second.body)).toEqual(['Omar']);
    expect(second.body).toMatchObject({ meta: { page: 2, pageSize: 2, total: 3, totalPages: 2 } });
  });

  it.each([
    ['name', 'KARIM'],
    ['email', 'k.alami@'],
    ['phone', '12 34'],
    ['company', 'logistique'],
  ])('finds a customer by %s', async (_field, search) => {
    await createCustomer({
      name: 'Karim',
      email: 'k.alami@atlas.example',
      phone: '06 12 34 56 78',
      company: 'Atlas Logistique',
    });
    await createCustomer({ name: 'Omar', email: 'omar@riad.example', phone: '05 99 88 77 66', company: 'Riad' });
    const client = await loginAs(await createUser());

    const res = await client.get('/api/customers').query({ search });

    expect(names(res.body)).toEqual(['Karim']);
  });

  it.each(['%', '_', '\\'])('searches %s as plain text', async (character) => {
    await createCustomer({ name: `Remise 10${character}` });
    await createCustomer({ name: 'Karim', email: 'karim@atlas.example' });
    const client = await loginAs(await createUser());

    const res = await client.get('/api/customers').query({ search: character });

    expect(names(res.body)).toEqual([`Remise 10${character}`]);
  });
});

describe('GET /api/companies', () => {
  it('returns the companies containing the text, sorted by name', async () => {
    for (const company of ['Riad Atlas', 'Pharmacie Centrale', 'Atlas Logistique']) await createCustomer({ company });
    const client = await loginAs(await createUser());

    const res = await client.get('/api/companies').query({ search: 'atlas' });

    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(['Atlas Logistique', 'Riad Atlas']);
  });

  it('returns 10 companies at most', async () => {
    await prisma.company.createMany({ data: Array.from({ length: 11 }, (_, i) => ({ name: `Atlas ${i}` })) });
    const client = await loginAs(await createUser());

    const res = await client.get('/api/companies').query({ search: 'atlas' });

    expect(names(res.body)).toHaveLength(10);
  });
});

describe('customer rules in the database', () => {
  it('refuses an email that is not in lowercase', async () => {
    await expect(createCustomer({ email: 'Karim@atlas.example' })).rejects.toThrow('customers_email_lowercase_chk');
  });

  it('refuses a customer with neither email nor phone', async () => {
    await expect(createCustomer({ email: null, phone: null })).rejects.toThrow('customers_contact_required_chk');
  });

  it('refuses to delete a company that still has customers', async () => {
    await createCustomer({ company: 'Atlas' });

    await expect(prisma.company.delete({ where: { name: 'Atlas' } })).rejects.toMatchObject({ code: 'P2003' });
  });
});
