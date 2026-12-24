import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Outlet, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { AppBoundary, PageBoundary } from './ErrorBoundaries';

function Crash(): never {
  throw new Error('render crash');
}

// A menu outside the boundary and the page inside it, like AppLayout.
function Layout() {
  return (
    <>
      <nav>
        <Link to="/crash">Page cassée</Link>
        <Link to="/other">Autre page</Link>
      </nav>
      <main>
        <PageBoundary>
          <Outlet />
        </PageBoundary>
      </main>
    </>
  );
}

function renderRoutes(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/crash" element={<Crash />} />
          <Route path="/other" element={<h1>Autre page</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

let consoleError: MockInstance<typeof console.error>;

// React reports every caught render error to console.error.
beforeEach(() => {
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe('PageBoundary', () => {
  it('replaces only the page with the recovery screen and keeps the menu', async () => {
    renderRoutes('/crash');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Cette page a rencontré une erreur.');
    expect(alert).toHaveTextContent('Rechargez la page. Si le problème continue, prévenez l’administrateur.');
    expect(screen.getByRole('button', { name: 'Recharger la page' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Autre page' })).toBeInTheDocument();
  });

  it('clears the recovery screen and renders the next page after a navigation', async () => {
    const user = userEvent.setup();
    renderRoutes('/crash');
    await screen.findByRole('alert');

    await user.click(screen.getByRole('link', { name: 'Autre page' }));

    expect(await screen.findByRole('heading', { name: 'Autre page' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('AppBoundary', () => {
  it('shows the recovery screen as a full page when a render error escapes the page area', async () => {
    render(
      <AppBoundary>
        <Crash />
      </AppBoundary>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Cette page a rencontré une erreur.');
    expect(screen.getByRole('button', { name: 'Recharger la page' })).toBeInTheDocument();
  });

  it('reports the crash to the browser console', async () => {
    render(
      <AppBoundary>
        <Crash />
      </AppBoundary>,
    );
    await screen.findByRole('alert');

    expect(consoleError).toHaveBeenCalled();
  });
});
