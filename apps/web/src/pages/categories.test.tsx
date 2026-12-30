import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import type { SessionUser } from '../auth/types';
import { calls, catalog, json, masterProfile, mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const master: SessionUser = {
  id: 2,
  phone: '+998901112233',
  fullName: 'Usta',
  role: 'MASTER',
  masterStatus: 'APPROVED',
  mustChangePassword: false,
};

const plumbingServices = [
  "Kran almashtirish yoki ta'mirlash",
  'Quvur oqishi',
  'Unitaz va rakovina',
  "Suv isitgich o'rnatish yoki ta'mirlash",
  'Tiqilib qolgan quvur',
  'Boshqa muammo',
];

const tileServices = [
  'Vanna/dush germetigini almashtirish',
  'Singan kafelni almashtirish (3 donagacha)',
  'Choklarni yangilash (zatirka, ~3 m² gacha)',
  'Vanna ekranini kafel bilan qoplash',
  'Kafel yotqizish (devor yoki pol, 4 m² gacha)',
  "Vanna o'rnatish",
  "Rakovina o'rnatish",
  "Unitaz o'rnatish",
  "Osma unitaz o'rnatish (installyatsiya bilan)",
  "Smesitel o'rnatish",
  'Oyna yoki javoncha osish',
  "Boshqa — usta ko'rib aytadi",
];

function serviceTexts() {
  return within(screen.getByRole('list', { name: /^(Elektrik|Santexnik|Kafel va hammom)$/ }))
    .getAllByRole('link')
    .map((link) => link.querySelector('[data-name]')?.textContent ?? '');
}

describe('customer categories', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the Elektrik, Santexnik and Kafel va hammom sections as links', async () => {
    mockApi(fetchMock, {});
    renderAt('/mijoz');
    const electric = await screen.findByRole('link', { name: /^Elektrik/ });
    const plumbing = screen.getByRole('link', { name: /^Santexnik/ });
    const tiles = screen.getByRole('link', { name: /^Kafel/ });
    expect(tiles).toHaveAttribute('href', '/mijoz/xizmat/kafel');
    expect(tiles).toHaveAccessibleName(/^Kafel va hammom\s?Kafel, vanna, unitaz, smesitel$/);
    expect(electric).toHaveAttribute('href', '/mijoz/xizmat/elektr');
    expect(electric).toHaveAccessibleName(/^Elektrik\s?Rozetka, chiroq, avtomat, sim$/);
    expect(plumbing).toHaveAttribute('href', '/mijoz/xizmat/santexnika');
    expect(plumbing).toHaveAccessibleName(/^Santexnik\s?Kran, quvur, unitaz, suv isitgich$/);
  });

  it('opens the Dezinfeksiya section with its six services', async () => {
    mockApi(fetchMock, {});
    renderAt('/mijoz/xizmat/dezinfeksiya');
    expect(await screen.findByRole('heading', { name: 'Dezinfeksiya', level: 1 })).toBeInTheDocument();
    for (const name of [
      'Tarakanlarga qarshi ishlov (1–2 xonali uy)',
      'Klopga qarshi ishlov (1–2 xonali uy)',
      'Kalamush va sichqonlarga qarshi (deratizatsiya)',
      'Chumoli, burga, pashshaga qarshi ishlov',
      "Virus, bakteriya va mog'orga qarshi dezinfeksiya",
    ]) {
      expect(await screen.findByText(name)).toBeInTheDocument();
    }
  });

  it('names the browser tab after the page', async () => {
    mockApi(fetchMock, {});
    renderAt('/mijoz/xizmat/elektr');
    expect(await screen.findByRole('heading', { name: 'Elektrik', level: 1 })).toBeInTheDocument();
    expect(document.title).toBe('Elektrik · Home Service');
  });

  it('moves focus to the heading of the page it opens', async () => {
    mockApi(fetchMock, {});
    renderAt('/mijoz');
    const electric = await screen.findByRole('link', { name: /^Elektrik/ });
    expect(document.title).toBe('Bosh sahifa · Home Service');
    expect(screen.getByRole('heading', { level: 1 })).not.toHaveFocus();
    await user.click(electric);
    const heading = await screen.findByRole('heading', { name: 'Elektrik', level: 1 });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(document.title).toBe('Elektrik · Home Service');
  });

  it('opens the plumbing page with its six services from the server and no prices', async () => {
    mockApi(fetchMock, {});
    renderAt('/mijoz');
    await user.click(await screen.findByRole('link', { name: /^Santexnik/ }));
    expect(await screen.findByRole('heading', { name: 'Santexnik', level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(serviceTexts()).toEqual(plumbingServices));
    expect(screen.getByRole('link', { name: 'Orqaga' })).toHaveAttribute('href', '/mijoz');
    expect(calls(fetchMock, 'GET', '/catalog')).toHaveLength(1);
  });

  it('opens the tile and bathroom page with its twelve services from the server', async () => {
    mockApi(fetchMock, {});
    const router = renderAt('/mijoz');
    await user.click(await screen.findByRole('link', { name: /^Kafel/ }));
    expect(await screen.findByRole('heading', { name: 'Kafel va hammom', level: 1 })).toBeInTheDocument();
    expect(document.title).toBe('Kafel va hammom · Home Service');
    await waitFor(() => expect(serviceTexts()).toEqual(tileServices));
    await user.click(screen.getByRole('link', { name: /^Kafel yotqizish/ }));
    expect(router.state.location.pathname).toBe('/mijoz/buyurtma');
    expect(router.state.location.search).toBe('?xizmat=kafelLay');
  });

  it('shows the catalog price next to each service and says the final price is named on site', async () => {
    mockApi(fetchMock, {});
    renderAt('/mijoz/xizmat/elektr');
    expect(await screen.findByRole('heading', { name: 'Elektrik', level: 1 })).toBeInTheDocument();
    await waitFor(() =>
      expect(serviceTexts()).toEqual([
        'Rozetka yoki kalit almashtirish',
        "Chiroq yoki qandil o'rnatish",
        'Avtomatni tekshirish va almashtirish',
        "Sim ta'miri, qisqa tutashuv",
        'Yangi liniya tortish',
        'Boshqa muammo',
      ]),
    );
    const prices = screen.getAllByText((_, node) => node?.hasAttribute('data-price') ?? false);
    expect(prices.map((node) => node.textContent?.replace(/\s/g, ' '))).toEqual([
      "60 000 so'm",
      "100 000 so'm",
      "80 000 so'm",
      "100 000 so'm",
      "150 000 so'mdan",
      "Usta ko'rib aytadi",
    ]);
    expect(screen.getByRole('main').textContent).not.toMatch(/Ko'rik|30%/);
    expect(
      screen.getByText(
        "Narx taxminiy — ustaning ish haqi. Yakuniy narxni usta joyida, ishni ko'rib aytadi. Material alohida to'lanadi.",
      ),
    ).toBeInTheDocument();
  });

  it('opens the order page when a service is tapped', async () => {
    mockApi(fetchMock, {});
    const router = renderAt('/mijoz/xizmat/elektr');
    await user.click(await screen.findByRole('link', { name: /^Yangi liniya tortish/ }));
    expect(router.state.location.pathname).toBe('/mijoz/buyurtma');
    expect(router.state.location.search).toBe('?xizmat=elektrLine');
  });

  it('shows the urgent banner without a surcharge for an urgent call', async () => {
    mockApi(fetchMock, {});
    const router = renderAt('/mijoz/xizmat/elektr?shoshilinch=1');
    expect(
      await screen.findByText('Shoshilinch chaqiruv: usta navbatda birinchi keladi'),
    ).toBeInTheDocument();
    await waitFor(() => expect(serviceTexts()).toHaveLength(6));
    expect(screen.getByRole('main').textContent).not.toMatch(/30%/);
    expect(screen.getByRole('main').textContent?.replace(/\s/g, ' ')).toContain("60 000 so'm");
    await user.click(screen.getByRole('link', { name: /^Rozetka/ }));
    expect(router.state.location.search).toBe('?xizmat=elektrSocket&shoshilinch=1');
  });

  it('offers a retry when the catalog does not load', async () => {
    let fail = true;
    mockApi(fetchMock, {
      'GET /catalog': () =>
        fail
          ? json(500, { code: 'INTERNAL', message: 'Serverda xato yuz berdi' })
          : json(200, { services: catalog }),
    });
    renderAt('/mijoz/xizmat/santexnika');
    expect(await screen.findByRole('alert')).toHaveTextContent('Serverda xato yuz berdi');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Qayta urinish' }));
    await waitFor(() => expect(serviceTexts()).toEqual(plumbingServices));
  });

  it('shows the not-found page for an unknown category', async () => {
    mockApi(fetchMock, {});
    renderAt('/mijoz/xizmat/yoq');
    expect(await screen.findByRole('heading', { name: 'Sahifa topilmadi' })).toBeInTheDocument();
  });

  it('sends a master who opens a category page to /usta', async () => {
    mockApi(
      fetchMock,
      { 'GET /master/profile': { profile: masterProfile() }, 'GET /master/orders/available': { orders: [] } },
      master,
    );
    const router = renderAt('/mijoz/xizmat/elektr');
    expect(await screen.findByRole('heading', { name: 'Yangi buyurtmalar', level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/usta');
  });
});
