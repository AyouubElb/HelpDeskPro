import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { HttpNetworkFrame } from 'msw/experimental';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './server';

const unhandled: string[] = [];

beforeAll(() =>
  server.listen({
    onUnhandledFrame({ frame, defaults }) {
      if (frame instanceof HttpNetworkFrame) unhandled.push(`${frame.data.request.method} ${frame.data.request.url}`);
      defaults.error();
    },
  }),
);

afterEach(() => {
  cleanup();
  server.resetHandlers();
  // 'error' alone only fails the request, and the page may render that as a normal error state.
  if (unhandled.length > 0) throw new Error(`Request without an MSW handler: ${unhandled.splice(0).join(', ')}`);
});

afterAll(() => server.close());
