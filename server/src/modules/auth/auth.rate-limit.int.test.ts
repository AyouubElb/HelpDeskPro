import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import { createUser } from '../../test/factories.js';

// Own file: Vitest loads modules fresh per file, so the login limiter starts from zero here.
describe('POST /api/auth/login', () => {
  it('refuses the 11th failed login from the same client with 429', async () => {
    const user = await createUser({ role: 'agent' });
    const failedLogin = () =>
      request(app).post('/api/auth/login').send({ email: user.email, password: 'wrong-password' });

    for (let attempt = 1; attempt <= 10; attempt += 1) {
      expect((await failedLogin()).status).toBe(401);
    }
    const res = await failedLogin();

    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ error: { code: 'TOO_MANY_REQUESTS' } });
  }, 15_000);
});
