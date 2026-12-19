import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { MemoryRouter } from 'react-router';
import { Toaster } from 'sonner';
import App from '../App';
import type { User } from '../types';
import { server } from './server';

/** Renders the real routes at `path`. `user: null` keeps the default 401 from GET /api/auth/me. */
export function renderPage(path: string, { user }: { user: User | null }) {
  if (user) server.use(http.get('*/api/auth/me', () => HttpResponse.json(user)));

  // A fresh cache per test, with the app's query defaults.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: false, refetchOnWindowFocus: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
}
