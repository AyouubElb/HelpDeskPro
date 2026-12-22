import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import { TEST_PASSWORD, createUser } from '../../test/factories.js';
import { loginAs } from '../../test/http.js';

describe('POST /api/auth/login', () => {
  it('returns the user and sets the session cookie for valid credentials', async () => {
    const user = await createUser({ role: 'agent' });

    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: TEST_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ id: user.id, name: user.name, email: user.email, role: 'agent' });
    expect(res.headers['set-cookie']?.[0]).toMatch(/^access_token=.+; .*HttpOnly/);
  });

  it('refuses a wrong password', async () => {
    const user = await createUser({ role: 'agent' });

    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: 'INVALID_CREDENTIALS' } });
    expect(res.headers['set-cookie']).toBeUndefined();
  });
});

describe('GET /api/auth/me', () => {
  it('returns the user of the session cookie', async () => {
    const user = await createUser({ role: 'admin' });
    const client = await loginAs(user);

    const res = await client.get('/api/auth/me');

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ id: user.id, name: user.name, email: user.email, role: 'admin' });
  });
});

describe('POST /api/auth/logout', () => {
  it('ends the session, so /me returns 401 afterwards', async () => {
    const client = await loginAs(await createUser({ role: 'agent' }));

    const logout = await client.post('/api/auth/logout');
    const res = await client.get('/api/auth/me');

    expect(logout.status).toBe(204);
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });
});
