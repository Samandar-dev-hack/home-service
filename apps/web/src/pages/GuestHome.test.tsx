import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import type { SessionUser } from '../auth/types';
import { uz } from '../i18n/uz';
import { bodyOf, calls, customer, json, masterUser, mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const anonymous = () => json(401, { code: 'UNAUTHENTICATED', message: 'Avval tizimga kiring' });

function signsInAs(who: SessionUser, path: 'register' | 'login') {
  let signedIn = false;
  mockApi(fetchMock, {
    'GET /auth/me': () => (signedIn ? json(200, { user: who }) : anonymous()),
    [`POST /auth/${path}`]: () => {
      signedIn = true;
      return json(200, { user: who });
    },
    'GET /addresses': { addresses: [] },
  });
}

function serviceTexts(category: string) {
  return within(screen.getByRole('list', { name: category }))
    .getAllByRole('link')
    .map((link) => link.querySelector('[data-name]')?.textContent ?? '');
}

async function register() {
  await user.type(screen.getByLabelText('Ism va familiya'), 'Ali Valiyev');
  await user.type(screen.getByLabelText('Telefon raqam'), '90 123 45 67');
  await user.type(screen.getByLabelText('Parol'), 'parol-12345');
  await user.click(screen.getByRole('button', { name: "Ro'yxatdan o'tish" }));
}

describe('guest home', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('explains the service to a signed-out visitor and leads to registration', async () => {
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/');
    expect(
      await screen.findByRole('heading', { name: 'Elektrik va santexnik uyingizga keladi', level: 1 }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Usta chaqirish · Home Service');
    expect(screen.getByRole('link', { name: "Ro'yxatdan o'tish" })).toHaveAttribute(
      'href',
      '/royxatdan-otish',
    );
    expect(screen.getByRole('link', { name: 'Kirish' })).toHaveAttribute('href', '/kirish');
    expect(
      within(screen.getByRole('list', { name: 'Nega biz' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toContain('Usta shaxsan tekshirilgan');
    expect(screen.getByRole('link', { name: 'Yordam va savollar' })).toHaveAttribute('href', '/yordam');
    expect(screen.queryByRole('button', { name: 'Chiqish' })).not.toBeInTheDocument();
  });

  it('shows the sections with the real services and their catalog prices', async () => {
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/');
    await screen.findByRole('list', { name: 'Elektrik' });
    await waitFor(() =>
      expect(serviceTexts('Elektrik')).toEqual([
        'Rozetka yoki kalit almashtirish',
        "Chiroq yoki qandil o'rnatish",
        'Avtomatni tekshirish va almashtirish',
        "Sim ta'miri, qisqa tutashuv",
        'Yangi liniya tortish',
        'Boshqa muammo',
      ]),
    );
    const socket = screen.getByRole('link', { name: /^Rozetka yoki kalit almashtirish/ });
    expect(socket.querySelector('[data-price]')?.textContent?.replace(/\s/g, ' ')).toBe("60 000 so'm");
    expect(serviceTexts('Santexnik')).toHaveLength(6);
    expect(serviceTexts('Kafel va hammom')).toHaveLength(12);
    expect(calls(fetchMock, 'GET', '/catalog')).toHaveLength(1);
  });

  it('sends a tapped service to registration with the order as the next page', async () => {
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/');
    const socket = await screen.findByRole('link', { name: /^Rozetka yoki kalit almashtirish/ });
    expect(socket).toHaveAttribute(
      'href',
      '/royxatdan-otish?next=%2Fmijoz%2Fbuyurtma%3Fxizmat%3DelektrSocket',
    );
  });

  it('shows how it works in four steps with the warranty and the urgent call', async () => {
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/');
    const how = await screen.findByRole('list', { name: 'Qanday ishlaydi' });
    expect(within(how).getAllByRole('listitem')).toHaveLength(4);
    expect(how).toHaveTextContent('Usta tanlangan 2 soatlik oraliqda keladi');
    expect(how).toHaveTextContent('Usta narxni joyida aytadi, ish tugagach tasdiqlaysiz');
    expect(
      screen.getByText('30 kun kafolat', { ignore: '[data-desktop-home] *, script, style' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Shoshilinch chaqiruv', { ignore: '[data-desktop-home] *, script, style' }),
    ).toBeInTheDocument();
  });

  it('offers a retry when the price list does not load', async () => {
    let healthy = false;
    mockApi(fetchMock, {
      'GET /auth/me': anonymous,
      'GET /catalog': () =>
        healthy
          ? json(200, { services: [] })
          : json(500, { code: 'INTERNAL', message: 'Serverda xato yuz berdi' }),
    });
    renderAt('/');
    expect(await screen.findByRole('alert')).toHaveTextContent('Serverda xato yuz berdi');
    healthy = true;
    await user.click(screen.getByRole('button', { name: 'Qayta urinish' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it("keeps sending a signed-in customer to the customer's own home", async () => {
    mockApi(fetchMock, {});
    const router = renderAt('/');
    expect(await screen.findByText('Assalomu alaykum, Ali Valiyev')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/mijoz');
  });

  it('opens the order for the tapped service after the guest registers', async () => {
    signsInAs(customer, 'register');
    const router = renderAt('/');
    await user.click(await screen.findByRole('link', { name: /^Rozetka yoki kalit almashtirish/ }));
    expect(await screen.findByRole('heading', { name: "Ro'yxatdan o'tish" })).toBeInTheDocument();
    await register();
    await waitFor(() => expect(router.state.location.pathname).toBe('/mijoz/buyurtma'));
    expect(router.state.location.search).toBe('?xizmat=elektrSocket');
    expect(bodyOf(calls(fetchMock, 'POST', '/auth/register')[0])).not.toHaveProperty('role');
    expect(sessionStorage.getItem('hs.welcome')).toBeNull();
  });

  it('keeps the next page when the guest switches from registration to login', async () => {
    signsInAs(customer, 'login');
    const router = renderAt('/royxatdan-otish?next=%2Fmijoz%2Fbuyurtma%3Fxizmat%3DsantexnikaTap');
    await user.click(await screen.findByRole('link', { name: 'Hisobim bor, kirish' }));
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Telefon raqam'), '90 123 45 67');
    await user.type(screen.getByLabelText('Parol'), 'parol-12345');
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/mijoz/buyurtma'));
    expect(router.state.location.search).toBe('?xizmat=santexnikaTap');
  });

  it('welcomes a master as usual instead of opening a customer order', async () => {
    signsInAs(masterUser, 'login');
    const router = renderAt('/kirish?next=%2Fmijoz%2Fbuyurtma%3Fxizmat%3DelektrSocket');
    await user.type(await screen.findByLabelText('Telefon raqam'), '90 111 22 33');
    await user.type(screen.getByLabelText('Parol'), 'parol-12345');
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/salom'));
  });

  it('never leaves the site for a next page on another host', async () => {
    signsInAs(customer, 'login');
    const router = renderAt('/kirish?next=%2F%2Fevil.example%2Fmijoz');
    await user.type(await screen.findByLabelText('Telefon raqam'), '90 123 45 67');
    await user.type(screen.getByLabelText('Parol'), 'parol-12345');
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/salom'));
  });
});

describe('guest home on a computer', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
  });

  it('opens as a website with the six sections in order and their pages', async () => {
    renderAt('/');
    const hero = await screen.findByRole('heading', { level: 1, name: uz.site.home.headline, hidden: true });
    const desktop = hero.closest('[data-desktop-home]') as HTMLElement;
    await within(desktop).findByRole('heading', { level: 2, name: uz.showcase.districtsTitle, hidden: true });
    expect(desktop.className).toContain('hidden');
    expect(desktop.className).toContain('lg:block');
    const headings = within(desktop)
      .getAllByRole('heading', { level: 2, hidden: true })
      .map((heading) => heading.textContent);
    expect(headings).toEqual([
      uz.site.home.aboutTitle,
      uz.site.home.servicesTitle,
      uz.site.home.stepsTitle,
      uz.showcase.districtsTitle,
      uz.site.home.mastersTitle,
      uz.site.home.orderTitle,
      uz.site.home.warrantyTitle,
      uz.showcase.faqTitle,
    ]);
    const hrefs = within(desktop)
      .getAllByRole('link', { name: uz.site.home.more, hidden: true })
      .map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual([
      '/biz-haqimizda',
      '/qanday-ishlaydi',
      '/ustalar-uchun',
      '/buyurtma-berish',
      '/kafolat',
    ]);
    expect(
      within(desktop).getByRole('combobox', { name: uz.site.home.searchService, hidden: true }),
    ).toBeInTheDocument();
  });
});
