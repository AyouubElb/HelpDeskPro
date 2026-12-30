import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeUser } from '../test/fixtures';
import { renderPage } from '../test/render';
import { server } from '../test/server';
import type { ApiErrorBody, User } from '../types';

afterEach(() => vi.unstubAllEnvs());

describe('LoginPage', () => {
  it('shows the API message when the credentials are wrong', async () => {
    server.use(
      http.post('*/api/auth/login', () =>
        HttpResponse.json<ApiErrorBody>(
          { error: { code: 'INVALID_CREDENTIALS', message: 'Email ou mot de passe incorrect.' } },
          { status: 401 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderPage('/login', { user: null });

    await user.type(await screen.findByLabelText('E-mail'), 'youssef@helpdeskpro.ma');
    await user.type(screen.getByLabelText('Mot de passe'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email ou mot de passe incorrect.');
  });

  it('opens the dashboard after a successful login', async () => {
    const agent = makeUser();
    server.use(http.post('*/api/auth/login', () => HttpResponse.json<User>(agent)));
    const user = userEvent.setup();
    renderPage('/login', { user: null });

    await user.type(await screen.findByLabelText('E-mail'), agent.email);
    await user.type(screen.getByLabelText('Mot de passe'), 'Agent123!');
    await user.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect(await screen.findByRole('heading', { name: 'Tableau de bord' })).toBeInTheDocument();
  });

  it('signs in with one click on a demo button when the demo setting is on', async () => {
    vi.stubEnv('VITE_DEMO_LOGIN', 'true');
    let sent: unknown;
    server.use(
      http.post('*/api/auth/login', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json<User>(makeUser());
      }),
    );
    const user = userEvent.setup();
    renderPage('/login', { user: null });

    await user.click(await screen.findByRole('button', { name: 'Comme Agent' }));

    expect(await screen.findByRole('heading', { name: 'Tableau de bord' })).toBeInTheDocument();
    expect(sent).toEqual({ email: 'youssef@helpdeskpro.ma', password: 'Agent123!' });
  });

  it('hides the demo buttons when the demo setting is off', async () => {
    vi.stubEnv('VITE_DEMO_LOGIN', '');
    renderPage('/login', { user: null });

    expect(await screen.findByRole('button', { name: 'Se connecter' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Comme/ })).not.toBeInTheDocument();
    expect(screen.queryByText('ou essayer la démo')).not.toBeInTheDocument();
  });
});
