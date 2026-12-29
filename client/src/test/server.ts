import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';
import type { ApiErrorBody, ChartDay, DashboardStats, TicketPage, User } from '../types';

// Answers every page needs; a test adds or overrides the rest with server.use().
export const server = setupServer(
  http.get('*/api/auth/me', () =>
    HttpResponse.json<ApiErrorBody>(
      { error: { code: 'UNAUTHORIZED', message: 'Session absente ou expirée. Veuillez vous reconnecter.' } },
      { status: 401 },
    ),
  ),
  http.get('*/api/dashboard/stats', () =>
    HttpResponse.json<DashboardStats>({ open: 0, inProgress: 0, overdue: 0, urgent: [] }),
  ),
  http.get('*/api/dashboard/chart', () => HttpResponse.json<{ data: ChartDay[] }>({ data: [] })),
  http.get('*/api/tickets', () =>
    HttpResponse.json<TicketPage>({ data: [], meta: { page: 1, pageSize: 5, total: 0, totalPages: 0 } }),
  ),
  http.get('*/api/users', () => HttpResponse.json<{ data: User[] }>({ data: [] })),
);
