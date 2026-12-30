import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import {
  adminUser,
  bodyOf,
  calls,
  customer,
  json,
  masterProfile,
  masterUser,
  mockApi,
  renderAt,
  stubFetch,
} from '../testing';
import { uz } from '../i18n/uz';
import type { SessionUser } from './types';

let fetchMock: Mock;

const user = userEvent.setup();

const forced: SessionUser = { ...masterUser, mustChangePassword: true };

const CHANGE = 'POST /auth/change-password';

function anonymous() {
  mockApi(fetchMock, { 'GET /auth/me': () => json(401, { code: 'UNAUTHENTICATED', message: 'x' }) });
}

describe('forced password change', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it.each(['/usta', '/usta/profil', '/', '/salom', '/kirish'])(
    'sends a user who must change the password from %s to the new password page',
    async (path) => {
      mockApi(fetchMock, {}, forced);
      const router = renderAt(path);
      expect(
        await screen.findByRole('heading', { name: "Yangi parol o'rnating", level: 1 }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/yangi-parol');
      expect(screen.getByText(/Admin bergan parol vaqtinchalik/)).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Orqaga' })).not.toBeInTheDocument();
    },
  );

  it('keeps a customer with the flag on the new password page too', async () => {
    mockApi(fetchMock, {}, { ...customer, mustChangePassword: true });
    const router = renderAt('/mijoz');
    await screen.findByRole('heading', { name: "Yangi parol o'rnating", level: 1 });
    expect(router.state.location.pathname).toBe('/yangi-parol');
  });

  it('asks for the current and the new password with the right autocomplete', async () => {
    mockApi(fetchMock, {}, forced);
    renderAt('/yangi-parol');
    const current = await screen.findByLabelText('Joriy parol');
    expect(current).toHaveAttribute('type', 'password');
    expect(current).toHaveAttribute('autocomplete', 'current-password');
    const next = screen.getByLabelText('Yangi parol');
    expect(next).toHaveAttribute('autocomplete', 'new-password');
    expect(next).toHaveAccessibleDescription('Kamida 8 ta belgi');
    await user.type(next, 'sirli-parol-1!');
    expect(document.querySelector('[data-score]')).toHaveAttribute('data-score', '4');
  });

  it('saves the new password, remembers the returned user and opens the role home', async () => {
    let me = forced;
    mockApi(fetchMock, {
      'GET /auth/me': () => json(200, { user: me }),
      [CHANGE]: () => {
        me = masterUser;
        return json(200, { user: me });
      },
      'GET /master/profile': { profile: masterProfile() },
      'GET /master/orders/available': { orders: [] },
    });
    const router = renderAt('/usta');
    await user.type(await screen.findByLabelText('Joriy parol'), 'k7Rm2pQx9a');
    await user.type(screen.getByLabelText('Yangi parol'), 'mening-parolim-7');
    await user.click(screen.getByRole('button', { name: 'Parolni saqlash' }));
    expect(await screen.findByRole('heading', { name: 'Yangi buyurtmalar', level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/usta');
    expect(bodyOf(calls(fetchMock, 'POST', '/auth/change-password')[0])).toEqual({
      currentPassword: 'k7Rm2pQx9a',
      newPassword: 'mening-parolim-7',
    });
  });

  it('ties a wrong current password to its field and keeps what was typed', async () => {
    mockApi(fetchMock, { [CHANGE]: () => json(400, { code: 'PASSWORD_WRONG', message: 'x' }) }, forced);
    renderAt('/yangi-parol');
    await user.type(await screen.findByLabelText('Joriy parol'), 'xato-parol');
    await user.type(screen.getByLabelText('Yangi parol'), 'mening-parolim-7');
    await user.click(screen.getByRole('button', { name: 'Parolni saqlash' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Joriy parol noto'g'ri");
    const current = screen.getByLabelText('Joriy parol');
    expect(current).toHaveAttribute('aria-invalid', 'true');
    expect(current).toHaveValue('xato-parol');
    expect(screen.getByLabelText('Yangi parol')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('button', { name: 'Parolni saqlash' })).toBeEnabled();
  });

  it.each([
    ['PASSWORD_SAME', 'Yangi parol eskisidan farq qilsin'],
    ['PASSWORD_SHORT', "Parol kamida 8 ta belgidan iborat bo'lsin"],
  ])('ties %s to the new password field', async (code, text) => {
    mockApi(fetchMock, { [CHANGE]: () => json(400, { code, message: 'x' }) }, forced);
    renderAt('/yangi-parol');
    await user.type(await screen.findByLabelText('Joriy parol'), 'k7Rm2pQx9a');
    await user.type(screen.getByLabelText('Yangi parol'), 'k7Rm2pQx9a');
    await user.click(screen.getByRole('button', { name: 'Parolni saqlash' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(screen.getByLabelText('Yangi parol')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Joriy parol')).not.toHaveAttribute('aria-invalid');
  });

  it('sends the request once while it is running', async () => {
    mockApi(fetchMock, { [CHANGE]: () => new Promise<Response>(() => {}) }, forced);
    renderAt('/yangi-parol');
    await user.type(await screen.findByLabelText('Joriy parol'), 'k7Rm2pQx9a');
    await user.type(screen.getByLabelText('Yangi parol'), 'mening-parolim-7');
    await user.click(screen.getByRole('button', { name: 'Parolni saqlash' }));
    expect(screen.getByRole('button', { name: 'Parolni saqlash' })).toBeDisabled();
    expect(calls(fetchMock, 'POST', '/auth/change-password')).toHaveLength(1);
  });

  it('lets a forced user log out instead', async () => {
    mockApi(fetchMock, { 'POST /auth/logout': () => new Response(null, { status: 204 }) }, forced);
    renderAt('/yangi-parol');
    await user.click(await screen.findByRole('button', { name: 'Chiqish' }));
    expect(await screen.findByRole('heading', { name: 'Kirish', level: 1 })).toBeInTheDocument();
  });

  it('sends a visitor without a session to the login page', async () => {
    anonymous();
    const router = renderAt('/yangi-parol');
    expect(await screen.findByRole('heading', { name: 'Kirish', level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/kirish');
  });

  it('opens for a user who came on purpose, with a way back, and returns home after saving', async () => {
    mockApi(fetchMock, { [CHANGE]: () => json(200, { user: customer }) });
    const router = renderAt('/yangi-parol');
    expect(
      await screen.findByRole('heading', { name: "Parolni o'zgartirish", level: 1 }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/yangi-parol');
    expect(screen.queryByText(/Admin bergan parol vaqtinchalik/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Orqaga' })).toHaveAttribute('href', '/mijoz');
    await user.type(screen.getByLabelText('Joriy parol'), 'eski-parol-1');
    await user.type(screen.getByLabelText('Yangi parol'), 'yangi-parol-2');
    await user.click(screen.getByRole('button', { name: 'Parolni saqlash' }));
    expect(await screen.findByText('Assalomu alaykum, Ali Valiyev')).toBeInTheDocument();
  });

  it('lands a stale tab on the new password page when the server asks for a new password', async () => {
    let me: SessionUser = adminUser;
    mockApi(fetchMock, {
      'GET /auth/me': () => json(200, { user: me }),
      'GET /admin/overview': () => {
        me = { ...adminUser, mustChangePassword: true };
        return json(403, { code: 'PASSWORD_CHANGE_REQUIRED', message: 'x' });
      },
    });
    const router = renderAt('/admin');
    expect(
      await screen.findByRole('heading', { name: "Yangi parol o'rnating", level: 1 }),
    ).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/yangi-parol'));
  });

  it('links to the password page from the customer profile', async () => {
    mockApi(fetchMock, { 'GET /addresses': { addresses: [] } });
    renderAt('/mijoz/profil');
    expect(await screen.findByRole('link', { name: "Parolni o'zgartirish" })).toHaveAttribute(
      'href',
      '/yangi-parol',
    );
  });

  it('links to the password page from the master settings', async () => {
    mockApi(fetchMock, { 'GET /master/profile': { profile: masterProfile() } }, masterUser);
    renderAt('/usta/profil/sozlamalar');
    expect(await screen.findByRole('link', { name: "Parolni o'zgartirish" })).toHaveAttribute(
      'href',
      '/yangi-parol',
    );
  });

  it('treats a suspended session like being logged out and explains it at the next login', async () => {
    mockApi(fetchMock, {
      'GET /auth/me': () => json(403, { code: 'ACCOUNT_SUSPENDED', message: 'x' }),
      'POST /auth/login': () => json(403, { code: 'ACCOUNT_SUSPENDED', message: 'x' }),
    });
    const router = renderAt('/usta');
    expect(await screen.findByRole('heading', { name: 'Kirish', level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/kirish');
    expect(screen.queryByRole('button', { name: 'Qayta urinish' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Telefon raqam'), '90 111 22 33');
    await user.type(screen.getByLabelText('Parol'), 'parol-12345');
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Hisobingiz vaqtincha to'xtatilgan. Qo'llab-quvvatlashga murojaat qiling",
    );
  });

  it('sends a master who is suspended in the middle of work to the login page', async () => {
    let suspended = false;
    mockApi(
      fetchMock,
      {
        'GET /auth/me': () =>
          suspended
            ? json(403, { code: 'ACCOUNT_SUSPENDED', message: 'x' })
            : json(200, { user: masterUser }),
        'GET /master/profile': { profile: masterProfile() },
        'GET /master/orders/available': { orders: [] },
        'GET /master/orders': () => {
          suspended = true;
          return json(403, { code: 'ACCOUNT_SUSPENDED', message: 'x' });
        },
      },
      masterUser,
    );
    renderAt('/usta');
    await screen.findByRole('heading', { name: 'Yangi buyurtmalar', level: 1 });
    await user.click(screen.getByRole('link', { name: 'Mening buyurtmalarim' }));
    expect(await screen.findByRole('heading', { name: 'Kirish', level: 1 })).toBeInTheDocument();
  });

  it('sends a tab whose session was ended elsewhere to the login page', async () => {
    let ended = false;
    mockApi(
      fetchMock,
      {
        'GET /auth/me': () =>
          ended ? json(401, { code: 'UNAUTHENTICATED', message: 'x' }) : json(200, { user: masterUser }),
        'GET /master/profile': { profile: masterProfile() },
        'GET /master/orders/available': { orders: [] },
        'GET /master/orders': () => {
          ended = true;
          return json(401, { code: 'UNAUTHENTICATED', message: 'x' });
        },
      },
      masterUser,
    );
    renderAt('/usta');
    await screen.findByRole('heading', { name: 'Yangi buyurtmalar', level: 1 });
    await user.click(screen.getByRole('link', { name: 'Mening buyurtmalarim' }));
    expect(await screen.findByRole('heading', { name: 'Kirish', level: 1 })).toBeInTheDocument();
  });
});

describe('password page on a computer', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('gives a signed-in customer their own menu, not the guest login and pitch', async () => {
    mockApi(fetchMock, {}, customer);
    renderAt('/yangi-parol');
    await screen.findByLabelText('Yangi parol');
    const link = await screen.findByRole('link', { name: uz.nav.orders, hidden: true });
    expect(link.closest('nav')).toHaveAttribute('aria-label', 'Sayt menyusi');
    for (const banner of screen.getAllByRole('banner', { hidden: true })) {
      expect(within(banner).queryByRole('link', { name: 'Kirish', hidden: true })).toBeNull();
    }
    expect(
      screen.queryByRole('heading', { name: 'Elektrik va santexnik uyingizga keladi', hidden: true }),
    ).toBeNull();
  });
});
