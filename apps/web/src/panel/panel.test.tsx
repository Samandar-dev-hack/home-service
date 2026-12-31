import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RouteObject } from 'react-router';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { SessionUser } from '../auth/types';
import { appRoutes, panelRoutes } from '../routes';
import {
  adminUser,
  availableOrder,
  bodyOf,
  calls,
  customer,
  json,
  masterOrder,
  masterProfile,
  masterUser,
  mockApi,
  renderAt,
  renderPanel,
  stubFetch,
  stubWidth,
} from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const anonymous = () => json(401, { code: 'UNAUTHENTICATED', message: 'x' });

function stubReplace(): Mock {
  const replace = vi.fn();
  vi.stubGlobal('location', { ...window.location, replace });
  return replace;
}

function paths(routes: RouteObject[], base = ''): string[] {
  return routes.flatMap((route) => {
    const own = route.index
      ? base
      : route.path?.startsWith('/')
        ? route.path
        : route.path
          ? [base, route.path].filter(Boolean).join('/')
          : base;
    const below = route.children ? paths(route.children, own) : [];
    return route.element && (route.path || route.index) && !route.children ? [own] : below;
  });
}

describe('route tables', () => {
  it('gives the panel only the pages of masters and a way out for the admin', () => {
    expect(paths(panelRoutes).sort()).toEqual(
      [
        '/',
        '/kirish',
        '/yangi-parol',
        '/parolni-unutdim',
        '/parolni-tiklash/:token',
        '/yordam',
        '/maxfiylik',
        '/shartlar',
        '/hisobni-ochirish',
        '/usta',
        '/usta/ariza',
        '/usta/yangi/:id',
        '/usta/buyurtmalar',
        '/usta/buyurtmalar/:id',
        '/usta/daromad',
        '/usta/profil',
        '/usta/profil/sozlamalar',
        '/admin/ustalar/*',
        '*',
      ].sort(),
    );
  });

  it('keeps every admin page on the app, the masters pages too', () => {
    const app = paths(appRoutes);
    expect(app).toEqual(expect.arrayContaining(['/', '/kirish', '/royxatdan-otish', '/salom', '/mijoz']));
    expect(app).toEqual(expect.arrayContaining(['/usta', '/usta/ariza', '/usta/profil', '/yangi-parol']));
    expect(app).toEqual(expect.arrayContaining(['/admin', '/admin/buyurtmalar', '/admin/foydalanuvchilar']));
    expect(app).toEqual(
      expect.arrayContaining(['/admin/ustalar', '/admin/ustalar/yangi', '/admin/ustalar/:id']),
    );
  });
});

describe('the panel for a visitor', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('sends a guest from the first page to the login page of the panel', async () => {
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    const router = renderPanel('/');
    expect(await screen.findByRole('heading', { name: 'Kirish', level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/kirish');
    expect(screen.getAllByText('Ustalar paneli').length).toBeGreaterThan(0);
    expect(screen.getByText("Hisobingiz yo'qmi?")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Usta bo'lib ro'yxatdan o'tish" })).toHaveAttribute(
      'href',
      `${window.location.protocol}//${window.location.host.replace(/^panel\./, '')}/royxatdan-otish?rol=usta`,
    );
    expect(document.title).toBe('Kirish · Ustalar paneli');
  });

  it.each(['/royxatdan-otish', '/salom', '/mijoz', '/admin', '/admin/buyurtmalar'])(
    'has no %s page',
    async (path) => {
      mockApi(fetchMock, {}, adminUser);
      renderPanel(path);
      expect(await screen.findByRole('heading', { name: 'Sahifa topilmadi', level: 1 })).toBeInTheDocument();
    },
  );

  it('logs an admin in and sends them to the masters page of the app', async () => {
    const replace = stubReplace();
    let me: SessionUser | null = null;
    mockApi(fetchMock, {
      'GET /auth/me': () => (me ? json(200, { user: me }) : anonymous()),
      'POST /auth/login': () => {
        me = adminUser;
        return json(200, { user: me });
      },
    });
    const router = renderPanel('/kirish');
    await user.type(await screen.findByLabelText('Telefon raqam'), '90 000 00 00');
    await user.type(screen.getByLabelText('Parol'), 'parol-12345');
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('http://localhost:3000/admin/ustalar'));
    expect(router.state.location.pathname).toBe('/admin/ustalar');
    expect(bodyOf(calls(fetchMock, 'POST', '/auth/login')[0])).toEqual({
      phone: '90 000 00 00',
      password: 'parol-12345',
    });
    expect(sessionStorage.getItem('hs.welcome')).toBeNull();
  });

  it('tells a suspended master why the login failed', async () => {
    mockApi(fetchMock, {
      'GET /auth/me': anonymous,
      'POST /auth/login': () => json(403, { code: 'ACCOUNT_SUSPENDED', message: 'x' }),
    });
    renderPanel('/kirish');
    await user.type(await screen.findByLabelText('Telefon raqam'), '90 111 22 33');
    await user.type(screen.getByLabelText('Parol'), 'parol-12345');
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Hisobingiz vaqtincha to'xtatilgan. Qo'llab-quvvatlashga murojaat qiling",
    );
    expect(screen.getByRole('button', { name: 'Kirish' })).toBeEnabled();
  });

  it('opens the help and legal pages for a guest', async () => {
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderPanel('/yordam');
    expect(await screen.findByRole('heading', { name: 'Yordam', level: 1 })).toBeInTheDocument();
    expect(document.title).toBe('Yordam · Ustalar paneli');
  });
});

describe('a customer on the panel', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it.each(['/', '/usta', '/admin/ustalar'])(
    'shows one screen that sends the customer to the app from %s',
    async (path) => {
      mockApi(fetchMock, {});
      const router = renderPanel(path);
      expect(
        await screen.findByRole('heading', { name: 'Bu sayt ustalar uchun', level: 1 }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/');
      expect(screen.getByText('Mijozlar ilovadan foydalanadi')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: "Ilovaga o'tish" })).toHaveAttribute(
        'href',
        'http://localhost:3000/',
      );
      expect(screen.queryByRole('navigation', { name: 'Panel menyusi' })).not.toBeInTheDocument();
    },
  );

  it('logs the customer out to the login page', async () => {
    let me: SessionUser | null = customer;
    mockApi(fetchMock, {
      'GET /auth/me': () => (me ? json(200, { user: me }) : anonymous()),
      'POST /auth/logout': () => {
        me = null;
        return new Response(null, { status: 204 });
      },
    });
    renderPanel('/');
    await user.click(await screen.findByRole('button', { name: 'Chiqish' }));
    expect(await screen.findByRole('heading', { name: 'Kirish', level: 1 })).toBeInTheDocument();
  });
});

describe('the panel shell', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  function master(handlers: Record<string, unknown> = {}, who: SessionUser = masterUser) {
    mockApi(
      fetchMock,
      {
        'GET /master/profile': { profile: masterProfile() },
        'GET /master/orders/available': { orders: [] },
        ...handlers,
      },
      who,
    );
  }

  it('sends an admin from the panel to the same masters page of the app', async () => {
    const replace = stubReplace();
    mockApi(fetchMock, {}, adminUser);
    renderPanel('/');
    await waitFor(() => expect(replace).toHaveBeenCalledWith('http://localhost:3000/admin/ustalar'));
    replace.mockClear();
    renderPanel('/admin/ustalar/7?tab=1');
    await waitFor(() => expect(replace).toHaveBeenCalledWith('http://localhost:3000/admin/ustalar/7?tab=1'));
    expect(screen.queryByRole('navigation', { name: 'Panel menyusi' })).not.toBeInTheDocument();
  });

  it('starts with a skip link to the main part', async () => {
    master();
    renderPanel('/usta');
    const skip = await screen.findByRole('link', { name: "Asosiy qismga o'tish" });
    expect(skip).toHaveAttribute('href', '#panel-main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'panel-main');
    await user.tab();
    expect(skip).toHaveFocus();
  });

  it('shows the name and the role in the side menu on a wide screen', async () => {
    stubWidth(1280);
    master({}, { ...masterUser, fullName: 'Jasur Usta' });
    renderPanel('/usta');
    const side = await screen.findByRole('complementary');
    expect(within(side).getByRole('navigation', { name: 'Panel menyusi' })).toBeInTheDocument();
    expect(within(side).getByText('Jasur Usta')).toBeInTheDocument();
    expect(within(side).getByText('Usta')).toBeInTheDocument();
    expect(within(side).getByRole('button', { name: /^Til/ })).toBeInTheDocument();
    expect(within(side).getByRole('button', { name: "Tungi ko'rinish" })).toBeInTheDocument();
    expect(within(side).getByRole('button', { name: 'Chiqish' })).toBeInTheDocument();
  });

  it('has no side menu on a narrow screen, where the menu is at the bottom', async () => {
    stubWidth(390);
    master();
    renderPanel('/usta');
    await screen.findByRole('navigation', { name: 'Panel menyusi' });
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chiqish' })).toBeInTheDocument();
  });

  it('logs out from the shell to the login page', async () => {
    let me: SessionUser | null = masterUser;
    master({
      'GET /auth/me': () => (me ? json(200, { user: me }) : anonymous()),
      'POST /auth/logout': () => {
        me = null;
        return new Response(null, { status: 204 });
      },
    });
    renderPanel('/usta');
    await user.click(await screen.findByRole('button', { name: 'Chiqish' }));
    expect(await screen.findByRole('heading', { name: 'Kirish', level: 1 })).toBeInTheDocument();
  });

  it('keeps a master out of the admin pages', async () => {
    mockApi(
      fetchMock,
      { 'GET /master/profile': { profile: masterProfile() }, 'GET /master/orders/available': { orders: [] } },
      masterUser,
    );
    const router = renderPanel('/admin/ustalar');
    expect(await screen.findByRole('heading', { name: 'Yangi buyurtmalar', level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/usta');
  });
});

describe('master pages inside the panel', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  function master(handlers: Record<string, unknown> = {}) {
    mockApi(
      fetchMock,
      {
        'GET /master/profile': { profile: masterProfile() },
        'GET /master/orders/available': { orders: [availableOrder(), availableOrder({ id: 10 })] },
        'GET /master/orders': { orders: [masterOrder(), masterOrder({ id: 10 })] },
        ...handlers,
      },
      masterUser,
    );
  }

  it('shows the new orders in the shell with the panel menu instead of the phone tab bar', async () => {
    master();
    const router = renderPanel('/');
    expect(await screen.findByRole('heading', { name: 'Yangi buyurtmalar', level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/usta');
    const nav = screen.getByRole('navigation', { name: 'Panel menyusi' });
    expect(within(nav).getByRole('link', { name: 'Yangi buyurtmalar' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Mening buyurtmalarim' })).toHaveAttribute(
      'href',
      '/usta/buyurtmalar',
    );
    expect(within(nav).getByRole('link', { name: 'Daromad' })).toHaveAttribute('href', '/usta/daromad');
    expect(within(nav).getByRole('link', { name: 'Profil' })).toHaveAttribute('href', '/usta/profil');
    expect(screen.queryByRole('navigation', { name: 'Usta menyusi' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(document.title).toBe('Yangi buyurtmalar · Ustalar paneli');
  });

  it('lays the order cards out in columns on the panel and in one column in the app', async () => {
    master();
    renderPanel('/usta');
    const first = await screen.findAllByRole('link', { name: /Rozetka yoki kalit almashtirish/ });
    expect(first[0].closest('ul')).toHaveClass('grid', 'md:grid-cols-2', 'xl:grid-cols-3');
  });

  it('keeps the one column list in the app', async () => {
    master();
    renderAt('/usta');
    const first = await screen.findAllByRole('link', { name: /Rozetka yoki kalit almashtirish/ });
    expect(first[0].closest('ul')).not.toHaveClass('md:grid-cols-2');
    expect(screen.getByRole('navigation', { name: 'Usta menyusi' })).toBeInTheDocument();
  });

  it('lays out my orders in columns and marks the menu', async () => {
    master();
    renderPanel('/usta/buyurtmalar');
    const first = await screen.findAllByRole('link', { name: /Rozetka yoki kalit almashtirish/ });
    expect(first[0].closest('ul')).toHaveClass('grid', 'md:grid-cols-2', 'xl:grid-cols-3');
    const nav = screen.getByRole('navigation', { name: 'Panel menyusi' });
    expect(within(nav).getByRole('link', { name: 'Mening buyurtmalarim' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('opens the profile and the work area inside the shell', async () => {
    master();
    renderPanel('/usta/profil');
    expect(await screen.findByRole('heading', { name: 'Profil', level: 1 })).toBeInTheDocument();
    await user.click(await screen.findByRole('link', { name: "O'zgartirish" }));
    expect(await screen.findByRole('heading', { name: 'Ish hududi', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Panel menyusi' })).toBeInTheDocument();
  });

  it('asks a new master for an own password first and then opens the orders', async () => {
    let me: SessionUser = { ...masterUser, mustChangePassword: true };
    master({
      'GET /auth/me': () => json(200, { user: me }),
      'POST /auth/change-password': () => {
        me = masterUser;
        return json(200, { user: me });
      },
    });
    const router = renderPanel('/usta');
    expect(
      await screen.findByRole('heading', { name: "Yangi parol o'rnating", level: 1 }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/yangi-parol');
    expect(screen.queryByRole('navigation', { name: 'Panel menyusi' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Joriy parol'), 'k7Rm2pQx9a');
    await user.type(screen.getByLabelText('Yangi parol'), 'mening-parolim-7');
    await user.click(screen.getByRole('button', { name: 'Parolni saqlash' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/usta'));
    expect(await screen.findByRole('heading', { name: 'Yangi buyurtmalar', level: 1 })).toBeInTheDocument();
  });
});
