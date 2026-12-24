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
  "Kran almashtirish yoki ta'mirlash100 000 so'm",
  "Quvur oqishi120 000 so'mdan",
  "Unitaz va rakovina150 000 so'mdan",
  "Suv isitgich o'rnatish yoki ta'mirlash250 000 so'mdan",
  "Tiqilib qolgan quvur100 000 so'm",
  "Boshqa muammoKo'rik 50 000 so'm",
];

const tileServices = [
  "Vanna/dush germetigini almashtirish150 000 so'm",
  "Singan kafelni almashtirish (3 donagacha)200 000 so'mdan",
  "Choklarni yangilash (zatirka, ~3 m² gacha)200 000 so'mdan",
  "Vanna ekranini kafel bilan qoplash450 000 so'mdan",
  "Kafel yotqizish (devor yoki pol, 4 m² gacha)550 000 so'mdan",
  "Boshqa — usta ko'rib aytadiKo'rik 50 000 so'm",
];

function serviceTexts() {
  return within(screen.getByRole('list', { name: /^(Elektrik|Santexnik|Kafel)$/ }))
    .getAllByRole('link')
    .map((link) =>
      `${link.querySelector('[data-name]')?.textContent ?? ''}${link.querySelector('[data-price]')?.textContent ?? ''}`.replace(
        / /g,
        ' ',
      ),
    );
}

describe('customer categories', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the Elektrik, Santexnik and Kafel sections as links', async () => {
    mockApi(fetchMock, {});
    renderAt('/mijoz');
    const electric = await screen.findByRole('link', { name: /^Elektrik/ });
    const plumbing = screen.getByRole('link', { name: /^Santexnik/ });
    const tiles = screen.getByRole('link', { name: /^Kafel/ });
    expect(tiles).toHaveAttribute('href', '/mijoz/xizmat/kafel');
    expect(tiles).toHaveAccessibleName(/^Kafel\s?Kafel yotqizish, choklar, germetik$/);
    expect(electric).toHaveAttribute('href', '/mijoz/xizmat/elektr');
    expect(electric).toHaveAccessibleName(/^Elektrik\s?Rozetka, chiroq, avtomat, sim$/);
    expect(plumbing).toHaveAttribute('href', '/mijoz/xizmat/santexnika');
    expect(plumbing).toHaveAccessibleName(/^Santexnik\s?Kran, quvur, unitaz, suv isitgich$/);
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

  it('opens the plumbing page with its six services and prices from the server', async () => {
    mockApi(fetchMock, {});
    renderAt('/mijoz');
    await user.click(await screen.findByRole('link', { name: /^Santexnik/ }));
    expect(await screen.findByRole('heading', { name: 'Santexnik', level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(serviceTexts()).toEqual(plumbingServices));
    expect(screen.getByRole('link', { name: 'Orqaga' })).toHaveAttribute('href', '/mijoz');
    expect(calls(fetchMock, 'GET', '/catalog')).toHaveLength(1);
  });

  it('opens the tile page with its six services and prices from the server', async () => {
    mockApi(fetchMock, {});
    const router = renderAt('/mijoz');
    await user.click(await screen.findByRole('link', { name: /^Kafel/ }));
    expect(await screen.findByRole('heading', { name: 'Kafel', level: 1 })).toBeInTheDocument();
    expect(document.title).toBe('Kafel · Home Service');
    await waitFor(() => expect(serviceTexts()).toEqual(tileServices));
    await user.click(screen.getByRole('link', { name: /^Kafel yotqizish/ }));
    expect(router.state.location.pathname).toBe('/mijoz/buyurtma');
    expect(router.state.location.search).toBe('?xizmat=kafelLay');
  });

  it('shows the price the server sends, not a built-in one', async () => {
    mockApi(fetchMock, {
      'GET /catalog': {
        services: catalog.map((service) =>
          service.key === 'elektrSocket' ? { ...service, amount: 70000 } : service,
        ),
      },
    });
    renderAt('/mijoz/xizmat/elektr');
    await waitFor(() => expect(serviceTexts()[0]).toBe("Rozetka yoki kalit almashtirish70 000 so'm"));
  });

  it('shows the labour price next to each electrical service', async () => {
    mockApi(fetchMock, {});
    renderAt('/mijoz/xizmat/elektr');
    expect(await screen.findByRole('heading', { name: 'Elektrik', level: 1 })).toBeInTheDocument();
    await waitFor(() =>
      expect(serviceTexts()).toEqual([
        "Rozetka yoki kalit almashtirish60 000 so'm",
        "Chiroq yoki qandil o'rnatish100 000 so'm",
        "Avtomatni tekshirish va almashtirish80 000 so'm",
        "Sim ta'miri, qisqa tutashuv100 000 so'm",
        "Yangi liniya tortish150 000 so'mdan",
        "Boshqa muammoKo'rik 50 000 so'm",
      ]),
    );
    expect(screen.getByText("Narx — ustaning ish haqi. Material alohida to'lanadi.")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Ishni qildirsangiz, ko'rik haqi alohida olinmaydi — faqat kelishilgan ish narxini to'laysiz.",
      ),
    ).toBeInTheDocument();
  });

  it('says nothing about the inspection fee when no service of the section is priced on site', async () => {
    mockApi(fetchMock, {
      'GET /catalog': { services: catalog.filter((service) => service.priceKind !== 'ON_SITE') },
    });
    renderAt('/mijoz/xizmat/elektr');
    await waitFor(() => expect(serviceTexts()).toHaveLength(5));
    expect(screen.queryByText(/ko'rik haqi alohida olinmaydi/)).not.toBeInTheDocument();
  });

  it('opens the order page when a service is tapped', async () => {
    mockApi(fetchMock, {});
    const router = renderAt('/mijoz/xizmat/elektr');
    await user.click(await screen.findByRole('link', { name: /^Yangi liniya tortish/ }));
    expect(router.state.location.pathname).toBe('/mijoz/buyurtma');
    expect(router.state.location.search).toBe('?xizmat=elektrLine');
  });

  it('shows the +30% banner and surcharged prices for an urgent call', async () => {
    mockApi(fetchMock, {});
    const router = renderAt('/mijoz/xizmat/elektr?shoshilinch=1');
    expect(await screen.findByText("Shoshilinch chaqiruv: narxlarga +30% qo'shilgan")).toBeInTheDocument();
    await waitFor(() =>
      expect(serviceTexts()).toEqual([
        "Rozetka yoki kalit almashtirish78 000 so'm",
        "Chiroq yoki qandil o'rnatish130 000 so'm",
        "Avtomatni tekshirish va almashtirish104 000 so'm",
        "Sim ta'miri, qisqa tutashuv130 000 so'm",
        "Yangi liniya tortish195 000 so'mdan",
        "Boshqa muammoKo'rik 65 000 so'm",
      ]),
    );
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
