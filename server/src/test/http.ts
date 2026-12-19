import request from 'supertest';
import { app } from '../app.js';
import { TEST_PASSWORD } from './factories.js';

/** A Supertest agent holding the user's session cookie. */
export async function loginAs(user: { email: string }) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email: user.email, password: TEST_PASSWORD });
  if (res.status !== 200) throw new Error(`loginAs(${user.email}) failed with ${res.status}`);
  return agent;
}
