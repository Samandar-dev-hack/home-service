import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appRoutes } from '../routes';
import { homePathFor } from './home-path';
import type { SessionUser } from './types';

const fetchMock = vi.fn();

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockMe(me: SessionUser | null) {
  fetchMock.mockImplementation(async (url: string) => {
    if (url === '/api/auth/me') {
      return me ? json(200, { user: me }) : json(401, { code: 'UNAUTHORIZED', message: 'Kirish kerak' });
    }
    if (url === '/api/master/profile' && me?.role === 'MASTER') {
      return json(200, {
        profile: {
          status: me.masterStatus,
          categories: ['elektr'],
          districtIds: [],
          about: '',
          documents: [{ id: 1 }],
          appliedAt: '2026-12-16T08:00:00.000Z',
        },
      });
    }
    return json(404, { code: 'NOT_FOUND', message: 'Topilmadi' });
  });
}

function mockLogoutThenAnonymous() {
  fetchMock.mockImplementation(async (url: string) => {
    if (url === '/api/auth/logout') {
      return new Response(null, { status: 204 });
    }
    return json(401, { code: 'UNAUTHORIZED', message: 'Kirish kerak' });
  });
}

function renderAt(path: string) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { queryClient };
}

const user = userEvent.setup();

const customer: SessionUser = {
  id: 1,
  phone: '+998901234567',
  fullName: 'Ali Valiyev',
  role: 'CUSTOMER',
  masterStatus: null,
  mustChangePassword: false,
};

describe('role routing', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  it.each([
    ['CUSTOMER', '/mijoz'],
    ['MASTER', '/usta'],
    ['ADMIN', '/admin'],
  ] as const)('homePathFor(%s) is %s', (role, path) => {
    expect(homePathFor(role)).toBe(path);
  });

  it('sends an anonymous visitor to the login page', async () => {
    mockMe(null);
    renderAt('/admin');
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeInTheDocument();
  });

  it("sends a customer who opens /admin to the customer's own home", async () => {
    mockMe(customer);
    renderAt('/admin');
    expect(await screen.findByText('Assalomu alaykum, Ali Valiyev')).toBeInTheDocument();
    expect(screen.queryByText('Tasdiq kutayotgan ustalar')).not.toBeInTheDocument();
  });

  it('shows the pending notice to a master who is not approved yet', async () => {
    mockMe({
      id: 2,
      phone: '+998901112233',
      fullName: 'Usta',
      role: 'MASTER',
      masterStatus: 'PENDING',
      mustChangePassword: false,
    });
    renderAt('/');
    expect(await screen.findByText(/Admin arizangizni ko'rib chiqadi/)).toBeInTheDocument();
  });

  it('returns to the login page after logout', async () => {
    mockMe(customer);
    renderAt('/mijoz');
    mockLogoutThenAnonymous();
    await user.click(await screen.findByRole('button', { name: 'Chiqish' }));
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeInTheDocument();
  });

  it('sends a logged-in user away from the login page to their home', async () => {
    mockMe(customer);
    renderAt('/kirish');
    expect(await screen.findByText('Assalomu alaykum, Ali Valiyev')).toBeInTheDocument();
  });

  it('has no password reset page any more', async () => {
    mockMe(null);
    renderAt('/parol-tiklash');
    expect(await screen.findByRole('heading', { name: 'Sahifa topilmadi' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Kirish' })).not.toBeInTheDocument();
  });

  it('shows nothing but the loading text while the session is being checked', () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderAt('/mijoz');
    expect(screen.getByText('Yuklanmoqda…')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Kirish' })).not.toBeInTheDocument();
  });

  it('shows the three counts to an admin', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url === '/api/auth/me'
        ? json(200, {
            user: {
              id: 9,
              phone: '+998900000000',
              fullName: 'Admin',
              role: 'ADMIN',
              masterStatus: null,
            },
          })
        : json(200, { customers: 3, masters: 2, pendingMasters: 1 }),
    );
    renderAt('/admin');
    expect(await screen.findByText('Tasdiq kutayotgan ustalar')).toBeInTheDocument();
    expect(screen.getByText('Mijozlar').parentElement).toHaveTextContent('3');
    expect(screen.getByText('Ustalar', { selector: 'span.text-sm' }).parentElement).toHaveTextContent('2');
    expect(screen.getByText('Tasdiq kutayotgan ustalar').parentElement).toHaveTextContent('1');
  });

  it('shows the dictionary text for the error code, not the server text, and retries when the overview fails', async () => {
    let overviewCalls = 0;
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/auth/me') {
        return json(200, {
          user: {
            id: 9,
            phone: '+998900000000',
            fullName: 'Admin',
            role: 'ADMIN',
            masterStatus: null,
          },
        });
      }
      if (url !== '/api/admin/overview') {
        return json(404, { code: 'NOT_FOUND', message: 'x' });
      }
      overviewCalls += 1;
      return overviewCalls === 1
        ? json(500, { code: 'INTERNAL', message: 'Boshqa server matni' })
        : json(200, { customers: 1, masters: 1, pendingMasters: 1 });
    });
    renderAt('/admin');
    expect(await screen.findByText('Serverda xato yuz berdi')).toBeInTheDocument();
    expect(screen.queryByText('Boshqa server matni')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Qayta urinish' }));
    expect(await screen.findByText('Tasdiq kutayotgan ustalar')).toBeInTheDocument();
  });

  it('does not show the previous admin counts to the next user after logout', async () => {
    const admin = (id: number): SessionUser => ({
      id,
      phone: '+998900000000',
      fullName: 'Admin',
      role: 'ADMIN',
      masterStatus: null,
      mustChangePassword: false,
    });
    fetchMock.mockImplementation(async (url: string) =>
      url === '/api/auth/me'
        ? json(200, { user: admin(9) })
        : json(200, { customers: 37, masters: 2, pendingMasters: 1 }),
    );
    renderAt('/admin');
    expect(await screen.findByText('37')).toBeInTheDocument();
    let loggedIn = false;
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/auth/logout') {
        return new Response(null, { status: 204 });
      }
      if (url === '/api/auth/login') {
        loggedIn = true;
        return json(200, { user: admin(10) });
      }
      if (url === '/api/auth/me' && loggedIn) {
        return json(200, { user: admin(10) });
      }
      if (url === '/api/admin/overview') {
        return new Promise(() => {});
      }
      return json(401, { code: 'UNAUTHORIZED', message: 'Kirish kerak' });
    });
    await user.click(screen.getByRole('button', { name: 'Chiqish' }));
    await screen.findByRole('heading', { name: 'Kirish' });
    await user.type(screen.getByLabelText('Telefon raqam'), '90 000 00 00');
    await user.type(screen.getByLabelText('Parol'), 'parol-12345');
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    await user.click(await screen.findByRole('link', { name: 'Davom etish' }));
    expect(await screen.findByText('Yuklanmoqda…')).toBeInTheDocument();
    expect(screen.queryByText('37')).not.toBeInTheDocument();
  });

  it('shows the error and stays on the page when logout fails', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url === '/api/auth/me'
        ? json(200, { user: customer })
        : json(500, { code: 'INTERNAL', message: 'Serverda xato yuz berdi' }),
    );
    renderAt('/mijoz');
    await user.click(await screen.findByRole('button', { name: 'Chiqish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Serverda xato yuz berdi');
    expect(screen.getByText('Assalomu alaykum, Ali Valiyev')).toBeInTheDocument();
  });

  it.each(['/mijoz', '/'])(
    'shows the error and a retry button, not the login page, when /auth/me fails on %s',
    async (path) => {
      let healthy = false;
      fetchMock.mockImplementation(async (url: string) => {
        if (url === '/api/auth/me') {
          return healthy
            ? json(200, { user: customer })
            : json(500, { code: 'INTERNAL', message: 'Serverda xato yuz berdi' });
        }
        return json(404, { code: 'NOT_FOUND', message: 'Topilmadi' });
      });
      renderAt(path);
      expect(await screen.findByRole('alert')).toHaveTextContent('Serverda xato yuz berdi');
      expect(screen.queryByRole('heading', { name: 'Kirish' })).not.toBeInTheDocument();
      healthy = true;
      await user.click(screen.getByRole('button', { name: 'Qayta urinish' }));
      expect(await screen.findByText('Assalomu alaykum, Ali Valiyev')).toBeInTheDocument();
    },
  );

  it('keeps the page visible when a background refresh of /auth/me fails', async () => {
    let healthy = true;
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/auth/me') {
        return healthy
          ? json(200, { user: customer })
          : json(500, { code: 'INTERNAL', message: 'Serverda xato yuz berdi' });
      }
      return json(404, { code: 'NOT_FOUND', message: 'Topilmadi' });
    });
    const { queryClient } = renderAt('/mijoz');
    expect(await screen.findByText('Assalomu alaykum, Ali Valiyev')).toBeInTheDocument();
    healthy = false;
    await act(() => queryClient.invalidateQueries({ queryKey: ['me'] }));
    await waitFor(() => expect(queryClient.getQueryState(['me'])?.status).toBe('error'));
    expect(screen.getByText('Assalomu alaykum, Ali Valiyev')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the not-found page with a link home', async () => {
    mockMe(customer);
    renderAt('/yoq-sahifa');
    expect(await screen.findByRole('heading', { name: 'Sahifa topilmadi' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bosh sahifaga' })).toHaveAttribute('href', '/');
  });
});
