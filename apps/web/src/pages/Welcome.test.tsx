import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '../auth/types';
import { passwordScore } from '../components/PasswordStrength';
import { appRoutes } from '../routes';

const fetchMock = vi.fn();

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockMe(me: SessionUser | null) {
  fetchMock.mockImplementation(async (url: string) =>
    url === '/api/auth/me'
      ? me
        ? json(200, { user: me })
        : json(401, { code: 'UNAUTHENTICATED', message: 'Avval tizimga kiring' })
      : json(404, { code: 'NOT_FOUND', message: 'Topilmadi' }),
  );
}

function renderAt(path: string) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

const customer: SessionUser = {
  id: 1,
  phone: '+998901234567',
  fullName: 'Ali Valiyev',
  role: 'CUSTOMER',
  masterStatus: null,
  mustChangePassword: false,
};

const master: SessionUser = {
  id: 2,
  phone: '+998901112233',
  fullName: 'Vali Usta',
  role: 'MASTER',
  masterStatus: 'PENDING',
  mustChangePassword: false,
};

describe('Welcome page', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('greets a customer by first name and offers both sections', async () => {
    mockMe(customer);
    renderAt('/salom');
    expect(await screen.findByRole('heading', { level: 1, name: 'Salom, Ali!' })).toBeInTheDocument();
    expect(screen.getByText('AV')).toBeInTheDocument();
    expect(screen.getByText('Qanday yordam kerak?')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Elektrik' })).toHaveAttribute('href', '/mijoz/xizmat/elektr');
    expect(screen.getByRole('link', { name: 'Santexnik' })).toHaveAttribute(
      'href',
      '/mijoz/xizmat/santexnika',
    );
    expect(screen.getByRole('link', { name: 'Bosh sahifa' })).toHaveAttribute('href', '/mijoz');
  });

  it('sends a master on to the master home', async () => {
    mockMe(master);
    renderAt('/salom');
    expect(await screen.findByRole('heading', { level: 1, name: 'Salom, Vali!' })).toBeInTheDocument();
    expect(screen.getByText('Xush kelibsiz! Hammasi tayyor.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Davom etish' })).toHaveAttribute('href', '/usta');
    expect(screen.queryByRole('link', { name: 'Elektrik' })).not.toBeInTheDocument();
  });

  it('shows the welcome page right after logging in through the real routes', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url === '/api/auth/me'
        ? json(401, { code: 'UNAUTHENTICATED', message: 'Avval tizimga kiring' })
        : url === '/api/auth/login'
          ? json(200, { user: customer })
          : json(404, { code: 'NOT_FOUND', message: 'Topilmadi' }),
    );
    const router = renderAt('/kirish');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Telefon raqam'), '90 123 45 67');
    await user.type(screen.getByLabelText('Parol'), 'sirli-parol-1');
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Salom, Ali!' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/salom');
    expect(sessionStorage.getItem('hs.welcome')).toBeNull();
  });

  it('sends a visitor without a session to the login page', async () => {
    mockMe(null);
    const router = renderAt('/salom');
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/kirish');
  });
});

describe('passwordScore', () => {
  it('grows with length, digits and symbols', () => {
    expect(passwordScore('')).toBe(0);
    expect(passwordScore('abc')).toBe(1);
    expect(passwordScore('abcdefgh')).toBe(2);
    expect(passwordScore('abcdefg1')).toBe(3);
    expect(passwordScore('sirli-parol-1')).toBe(4);
  });
});
