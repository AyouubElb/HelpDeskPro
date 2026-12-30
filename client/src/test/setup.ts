import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { HttpNetworkFrame } from 'msw/experimental';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { server } from './server';

// The default 1 s wait is too short when every file runs at once on a busy machine.
configure({ asyncUtilTimeout: 5_000 });
vi.setConfig({ testTimeout: 20_000 });

// jsdom has no showModal or close.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  if (!this.open) return;
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

window.matchMedia = () => ({ matches: false }) as MediaQueryList;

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
