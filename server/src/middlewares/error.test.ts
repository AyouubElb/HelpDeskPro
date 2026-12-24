import express from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { z } from 'zod';
import { conflict } from '../lib/errors.js';
import { errorHandler, notFoundHandler } from './error.js';
import { requestId } from './request-id.js';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// The real middlewares around a few routes, so no database is needed.
function buildApp() {
  const app = express();
  app.use(requestId);
  app.use(express.json());
  app.get('/ok', (_req, res) => {
    res.json({ ok: true });
  });
  app.post('/echo', (req, res) => {
    res.json(req.body);
  });
  app.get('/boom', () => {
    throw new Error('secret SQL text');
  });
  app.get('/conflict', () => {
    throw conflict('TICKET_MODIFIED', 'Le ticket a été modifié entre-temps.');
  });
  app.get('/invalid', () => {
    z.object({ title: z.string() }).parse({});
  });
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

const app = buildApp();

describe('requestId', () => {
  it.each([
    ['a success', () => request(app).get('/ok'), 200],
    ['the unknown route 404', () => request(app).get('/nope'), 404],
    [
      'a malformed JSON 400',
      () => request(app).post('/echo').set('Content-Type', 'application/json').send('{bad'),
      400,
    ],
  ])('puts a UUID v4 in the X-Request-Id header of %s', async (_label, send, status) => {
    const res = await send();

    expect(res.status).toBe(status);
    expect(res.headers['x-request-id']).toMatch(UUID_V4);
  });

  it('ignores an X-Request-Id sent by the caller', async () => {
    const res = await request(app).get('/ok').set('X-Request-Id', 'injected');

    expect(res.headers['x-request-id']).toMatch(UUID_V4);
    expect(res.headers['x-request-id']).not.toBe('injected');
  });

  it('gives each request its own id', async () => {
    const first = await request(app).get('/ok');
    const second = await request(app).get('/ok');

    expect(first.headers['x-request-id']).not.toBe(second.headers['x-request-id']);
  });
});

describe('errorHandler', () => {
  let consoleError: MockInstance<typeof console.error>;

  beforeEach(() => {
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it('answers an unexpected error with 500 INTERNAL_ERROR and the request id from the header', async () => {
    const res = await request(app).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ error: { code: 'INTERNAL_ERROR', requestId: res.headers['x-request-id'] } });
  });

  it('never puts the error text or its stack in the 500 body', async () => {
    const res = await request(app).get('/boom');

    expect(res.text).not.toContain('secret SQL text');
  });

  it('logs the unexpected error once, prefixed with the request id, method and full URL', async () => {
    const res = await request(app).get('/boom?x=1');

    expect(consoleError).toHaveBeenCalledOnce();
    expect(consoleError).toHaveBeenCalledWith(
      `[${res.headers['x-request-id']}] GET /boom?x=1`,
      expect.objectContaining({ message: 'secret SQL text' }),
    );
  });

  it.each([
    ['an AppError 409', '/conflict', 409, 'TICKET_MODIFIED'],
    ['a Zod validation 400', '/invalid', 400, 'VALIDATION_ERROR'],
    ['the unknown route 404', '/nope', 404, 'NOT_FOUND'],
  ])('leaves requestId out of the body of %s', async (_label, path, status, code) => {
    const res = await request(app).get(path);

    expect(res.status).toBe(status);
    expect(res.body).toMatchObject({ error: { code } });
    expect(res.body).not.toHaveProperty('error.requestId');
  });

  it('leaves requestId out of the body of a malformed JSON 400', async () => {
    const res = await request(app).post('/echo').set('Content-Type', 'application/json').send('{bad');

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    expect(res.body).not.toHaveProperty('error.requestId');
  });
});
