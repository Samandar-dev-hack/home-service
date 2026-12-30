import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { MasterOrder, MasterProfile } from '../master/types';
import { ORDER_REFRESH_MS } from '../orders/hooks';
import {
  availableOrder,
  bodyOf,
  calls,
  json,
  masterOrder,
  masterProfile,
  masterUser,
  mockApi,
  positionAt,
  positionFails,
  renderAt,
  stubFetch,
  stubGeolocation,
  unstubGeolocation,
  type Handler,
} from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const AVAILABLE = 'GET /master/orders/available';

function master(handlers: Record<string, Handler | unknown>, profile: MasterProfile = masterProfile()) {
  mockApi(fetchMock, { 'GET /master/profile': { profile }, ...handlers }, masterUser);
}

function photoFile(name = 'ish.jpg', type = 'image/jpeg'): File {
  return new File(['x'], name, { type });
}

describe('the work area of a master', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the sections read-only and saves only the districts and the about text', async () => {
    let profile = masterProfile({ categories: ['santexnika'], districtIds: [12] });
    master({
      'GET /master/profile': () => json(200, { profile }),
      'PUT /master/profile': (init: RequestInit | undefined) => {
        profile = { ...profile, ...(bodyOf(init!) as Partial<MasterProfile>) };
        return json(200, { profile });
      },
    });
    const router = renderAt('/usta/ariza');
    expect(await screen.findByRole('heading', { name: 'Ish hududi', level: 1 })).toBeInTheDocument();
    expect(await screen.findByText('Santexnik')).toBeInTheDocument();
    expect(screen.getByText("Bo'limni admin o'zgartiradi")).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Santexnik/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Elektrik/ })).not.toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(screen.queryByText(/hujjat/i)).not.toBeInTheDocument();

    expect(await screen.findByRole('checkbox', { name: 'Yunusobod' })).toBeChecked();
    const about = screen.getByLabelText("O'zingiz haqingizda");
    expect(about).toHaveValue('10 yillik tajriba');
    await user.click(screen.getByRole('checkbox', { name: 'Chilonzor' }));
    await user.clear(about);
    await user.type(about, '  12 yil tajriba  ');
    await user.click(screen.getByRole('button', { name: 'Saqlash' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/usta/profil'));
    expect(bodyOf(calls(fetchMock, 'PUT', '/master/profile')[0])).toEqual({
      districtIds: [2, 12],
      about: '12 yil tajriba',
    });
    expect(await screen.findByText('Chilonzor · Yunusobod')).toBeInTheDocument();
  });

  it('asks for at least one district before saving', async () => {
    master({}, masterProfile({ districtIds: [2] }));
    renderAt('/usta/ariza');
    await user.click(await screen.findByRole('checkbox', { name: 'Chilonzor' }));
    await user.click(screen.getByRole('button', { name: 'Saqlash' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Kamida bitta tumanni tanlang');
    expect(calls(fetchMock, 'PUT', '/master/profile')).toHaveLength(0);
  });

  it('shows the server answer when saving fails', async () => {
    master({ 'PUT /master/profile': () => json(400, { code: 'DISTRICTS_INVALID', message: 'x' }) });
    renderAt('/usta/ariza');
    await screen.findByRole('checkbox', { name: 'Chilonzor' });
    await user.click(screen.getByRole('button', { name: 'Saqlash' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Kamida bitta tumanni tanlang');
    expect(screen.getByRole('button', { name: 'Saqlash' })).toBeEnabled();
  });
});

describe('a master who is not active', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    vi.stubEnv('VITE_SUPPORT_PHONE', '+998 71 200 00 00');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('tells a master who sent the application that it is being reviewed', async () => {
    master({}, masterProfile({ status: 'PENDING' }));
    renderAt('/usta');
    expect(
      await screen.findByRole('heading', { name: "Arizangiz ko'rib chiqilmoqda", level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Admin arizangizni ko'rib chiqadi/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Qo'ng'iroq qilish/ })).toHaveAttribute(
      'href',
      'tel:+998712000000',
    );
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(calls(fetchMock, 'GET', '/master/orders/available')).toHaveLength(0);
  });

  it('walks a new master through the trade and the place, then sends the application', async () => {
    let profile = masterProfile({ status: 'PENDING', appliedAt: null, categories: [], districtIds: [], about: '' });
    master(
      {
        'GET /master/profile': () => json(200, { profile }),
        'PUT /master/application': (init: RequestInit | undefined) => {
          profile = {
            ...profile,
            ...(bodyOf(init!) as Partial<MasterProfile>),
            appliedAt: '2026-12-30T10:00:00.000Z',
          };
          return json(200, { profile });
        },
      },
      profile,
    );
    renderAt('/usta');
    expect(await screen.findByRole('heading', { name: "Qaysi bo'limda ishlaysiz?", level: 1 })).toBeInTheDocument();
    expect(screen.getByText('1-qadam / 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Davom etish' }));
    expect(screen.getByRole('alert')).toHaveTextContent("Kamida bitta bo'limni tanlang");

    await user.click(screen.getByRole('checkbox', { name: /^Eshik/ }));
    await user.click(screen.getByRole('checkbox', { name: /^Elektrik/ }));
    await user.click(screen.getByRole('button', { name: 'Davom etish' }));

    expect(await screen.findByRole('heading', { name: 'Yashash va ish joyi', level: 1 })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Arizani yuborish' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Yashash tumaningiz va manzilingizni yozing');
    expect(screen.getByLabelText('Qaysi tuman yoki shaharda?')).toBeDisabled();
    await user.selectOptions(screen.getByLabelText('Qaysi viloyatda yashaysiz?'), 'Toshkent viloyati');
    await user.selectOptions(screen.getByLabelText('Qaysi tuman yoki shaharda?'), 'Chirchiq shahri');
    await user.type(screen.getByLabelText("Manzilingiz (ko'cha, uy)"), "  Qatortol ko'chasi, 12  ");
    await user.click(screen.getByRole('button', { name: 'Arizani yuborish' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Kamida bitta tumanni tanlang');
    await user.click(screen.getByRole('checkbox', { name: 'Yunusobod' }));
    await user.type(screen.getByLabelText("O'zingiz haqingizda"), '5 yil');
    await user.click(screen.getByRole('button', { name: 'Arizani yuborish' }));

    expect(
      await screen.findByRole('heading', { name: "Arizangiz ko'rib chiqilmoqda", level: 1 }),
    ).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'PUT', '/master/application')[0])).toEqual({
      categories: ['elektr', 'eshik'],
      homeRegion: 'toshkent-viloyati',
      homeDistrict: 'chirchiq-shahri',
      homeAddress: "Qatortol ko'chasi, 12",
      districtIds: [12],
      about: '5 yil',
    });
  });

  it('lets a rejected master fix the application and send it again', async () => {
    master(
      { 'PUT /master/application': () => json(200, { profile: masterProfile({ status: 'PENDING' }) }) },
      masterProfile({
        status: 'REJECTED',
        homeRegion: 'toshkent-shahri',
        homeDistrict: 'chilonzor-tumani',
        homeAddress: 'Bunyodkor 5',
      }),
    );
    renderAt('/usta');
    expect(await screen.findByText(/Oldingi arizangiz rad etilgan/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /^Elektrik/ })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Davom etish' }));
    expect(await screen.findByLabelText("Manzilingiz (ko'cha, uy)")).toHaveValue('Bunyodkor 5');
    await user.click(screen.getByRole('button', { name: 'Arizani yuborish' }));
    expect(
      await screen.findByRole('heading', { name: "Arizangiz ko'rib chiqilmoqda", level: 1 }),
    ).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'PUT', '/master/application')[0])).toMatchObject({
      categories: ['elektr'],
      homeRegion: 'toshkent-shahri',
      homeDistrict: 'chilonzor-tumani',
      districtIds: [2],
    });
  });

  it('tells a suspended master that the account is stopped', async () => {
    master({}, masterProfile({ status: 'SUSPENDED' }));
    renderAt('/usta');
    expect(
      await screen.findByRole('heading', { name: "Hisobingiz to'xtatilgan", level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Hisobingiz vaqtincha to'xtatilgan/)).toBeInTheDocument();
  });
});

describe('new orders for an approved master', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  afterEach(() => {
    unstubGeolocation();
    vi.useRealTimers();
  });

  it('lists orders without a location and shows the details on the card', async () => {
    master({
      [AVAILABLE]: {
        orders: [
          availableOrder({ id: 9, urgent: true, distanceKm: null }),
          availableOrder({ id: 7, serviceKey: 'elektrLamp', districtId: 12, distanceKm: 12 }),
        ],
      },
    });
    renderAt('/usta');
    expect(await screen.findByRole('heading', { name: 'Yangi buyurtmalar', level: 1 })).toBeInTheDocument();
    const first = await screen.findByRole('link', { name: /Rozetka yoki kalit almashtirish/ });
    expect(first).toHaveAttribute('href', '/usta/yangi/9');
    expect(first).toHaveTextContent('Shoshilinch');
    expect(first).toHaveTextContent('Chilonzor');
    expect(first).toHaveTextContent('Bugun');
    expect(first).not.toHaveTextContent('km');
    expect(first).not.toHaveTextContent("so'm");
    const second = screen.getByRole('link', { name: /Chiroq yoki qandil/ });
    expect(second).toHaveTextContent('~12 km');
    expect(second).toHaveTextContent('Yunusobod');
    expect(calls(fetchMock, 'GET', '/master/orders/available')).not.toHaveLength(0);
    expect(screen.getByRole('navigation', { name: 'Usta menyusi' })).toBeInTheDocument();
  });

  it('sends the location and shows the distance with a comma', async () => {
    const getCurrentPosition = stubGeolocation();
    getCurrentPosition.mockImplementation(positionAt(41.3385, 69.2853));
    master({ 'GET /master/orders/available?lat=41.3385&lon=69.2853': { orders: [availableOrder()] } });
    renderAt('/usta');
    const card = await screen.findByRole('link', { name: /Rozetka/ });
    expect(card).toHaveTextContent('~3,2 km');
    expect(screen.getByText('Masofa joylashuvingizdan hisoblangan')).toBeInTheDocument();
  });

  it('still lists orders when the location is refused', async () => {
    const getCurrentPosition = stubGeolocation();
    getCurrentPosition.mockImplementation(positionFails(1));
    master({ [AVAILABLE]: { orders: [availableOrder({ distanceKm: null })] } });
    renderAt('/usta');
    expect(await screen.findByRole('link', { name: /Rozetka/ })).toBeInTheDocument();
    expect(
      await screen.findByText("Joylashuvga ruxsat berilmadi. Buyurtmalar masofasiz ko'rsatiladi"),
    ).toBeInTheDocument();
  });

  it('says when there are no new orders', async () => {
    master({ [AVAILABLE]: { orders: [] } });
    renderAt('/usta');
    expect(await screen.findByText("Hozircha yangi buyurtma yo'q")).toBeInTheDocument();
  });

  it('refreshes the list every 20 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let orders = [availableOrder()];
    master({ [AVAILABLE]: () => json(200, { orders }) });
    renderAt('/usta');
    await screen.findByRole('link', { name: /Rozetka/ });
    orders = [...orders, availableOrder({ id: 10, serviceKey: 'elektrBreaker' })];
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ORDER_REFRESH_MS);
    });
    expect(await screen.findByRole('link', { name: /Avtomatni tekshirish/ })).toBeInTheDocument();
  });

  it('shows the checking screen when the server says the master is not approved', async () => {
    let profile = masterProfile();
    master({
      'GET /master/profile': () => json(200, { profile }),
      [AVAILABLE]: () => {
        profile = masterProfile({ status: 'PENDING' });
        return json(403, { code: 'MASTER_NOT_APPROVED', message: 'Arizangiz hali tasdiqlanmagan' });
      },
    });
    renderAt('/usta');
    expect(
      await screen.findByRole('heading', { name: "Arizangiz ko'rib chiqilmoqda", level: 1 }),
    ).toBeInTheDocument();
  });
});

describe('a new order in detail', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the order without the exact address and takes it', async () => {
    let taken = false;
    master({
      [AVAILABLE]: () => json(200, { orders: taken ? [] : [availableOrder({ photos: [{ id: 3 }] })] }),
      'POST /master/orders/9/take': () => {
        taken = true;
        return json(200, { order: masterOrder() });
      },
      'GET /master/orders/9': { order: masterOrder() },
      'GET /master/orders': { orders: [masterOrder()] },
    });
    renderAt('/usta/yangi/9');
    expect(await screen.findByText('Rozetka uchqun chiqaryapti')).toBeInTheDocument();
    expect(screen.getByText('~3,2 km')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '1-rasm' })).toHaveAttribute('src', '/api/orders/9/photos/3');
    expect(
      screen.getByText("Aniq manzil va mijoz telefoni qabul qilgandan keyin ko'rinadi"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Bunyodkor/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Qabul qilish' }));
    expect(await screen.findByRole('link', { name: "Mijozga qo'ng'iroq qilish" })).toHaveAttribute(
      'href',
      'tel:+998901234567',
    );
    expect(screen.getByText(/Buyurtma sizniki!/)).toBeInTheDocument();
    expect(calls(fetchMock, 'POST', '/master/orders/9/take')).toHaveLength(1);
  });

  it('goes back to the list when another master took the order first', async () => {
    let taken = false;
    master({
      [AVAILABLE]: () => json(200, { orders: taken ? [] : [availableOrder()] }),
      'POST /master/orders/9/take': () => {
        taken = true;
        return json(409, { code: 'ORDER_TAKEN', message: 'Buyurtmani boshqa usta oldi' });
      },
    });
    renderAt('/usta/yangi/9');
    await user.click(await screen.findByRole('button', { name: 'Qabul qilish' }));
    expect(await screen.findByRole('heading', { name: 'Yangi buyurtmalar', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Buyurtmani boshqa usta oldi')).toBeInTheDocument();
    expect(await screen.findByText("Hozircha yangi buyurtma yo'q")).toBeInTheDocument();
  });

  it('shows the busy limit and stays on the order', async () => {
    master({
      [AVAILABLE]: { orders: [availableOrder()] },
      'POST /master/orders/9/take': () =>
        json(409, {
          code: 'MASTER_BUSY',
          message: "Avval faol buyurtmalaringizni tugating (ko'pi bilan 3 ta)",
        }),
    });
    renderAt('/usta/yangi/9');
    await user.click(await screen.findByRole('button', { name: 'Qabul qilish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Avval faol buyurtmalaringizni tugating');
    expect(screen.getByRole('button', { name: 'Qabul qilish' })).toBeEnabled();
  });

  it('says the order is gone when it is not in the list any more', async () => {
    master({ [AVAILABLE]: { orders: [] } });
    renderAt('/usta/yangi/9');
    expect(await screen.findByText(/Bu buyurtma endi yo'q/)).toBeInTheDocument();
  });
});

describe("the master's own orders", () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('lists the taken orders without an assignment mark', async () => {
    master({
      'GET /master/orders': {
        orders: [masterOrder(), masterOrder({ id: 4, status: 'CONFIRMED' })],
      },
    });
    renderAt('/usta/buyurtmalar');
    expect(
      await screen.findByRole('heading', { name: 'Mening buyurtmalarim', level: 1 }),
    ).toBeInTheDocument();
    const links = await screen.findAllByRole('link', { name: /Rozetka/ });
    expect(links[0]).toHaveAttribute('href', '/usta/buyurtmalar/9');
    expect(links[0]).toHaveTextContent('Usta qabul qildi');
    expect(links[0]).not.toHaveTextContent('Admin sizga belgiladi');
    expect(links[1]).toHaveAttribute('href', '/usta/buyurtmalar/4');
    expect(links[1]).toHaveTextContent('Tasdiqlandi');
  });

  it('shows the customer, the full address and the Yandex links', async () => {
    master({ 'GET /master/orders/9': { order: masterOrder() } });
    renderAt('/usta/buyurtmalar/9');
    expect(await screen.findByText('Ali Valiyev')).toBeInTheDocument();
    expect(await screen.findByText('Chilonzor, Bunyodkor 12, 5-xonadon')).toBeInTheDocument();
    const map = screen.getByRole('link', { name: 'Yandex Xaritada ochish' });
    expect(map).toHaveAttribute('href', 'https://yandex.uz/maps/?pt=69.2853,41.3385&z=17&l=map');
    expect(map).toHaveAttribute('target', '_blank');
    expect(map).toHaveAttribute('rel', 'noopener noreferrer');
    const route = screen.getByRole('link', { name: "Yo'l ko'rsatish" });
    expect(route).toHaveAttribute('href', 'https://yandex.uz/maps/?rtext=~41.3385,69.2853&rtt=auto');
    const taxiUrl =
      'https://3.redirect.appmetrica.yandex.com/route?end-lat=41.3385&end-lon=69.2853&ref=homeservice&appmetrica_tracking_id=1178268795219780156';
    expect(screen.getByRole('link', { name: "Yandex Go'da taksi" })).toHaveAttribute('href', taxiUrl);
    const address = screen.getByRole('link', { name: /^Yandex Go'da shu manzilga taksi chaqirish: / });
    expect(address).toHaveAttribute('href', taxiUrl);
    expect(address).toHaveAttribute('target', '_blank');
    expect(route).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('hides the map links when the order has no location', async () => {
    master({ 'GET /master/orders/9': { order: masterOrder({ latitude: null, longitude: null }) } });
    renderAt('/usta/buyurtmalar/9');
    await screen.findByText('Ali Valiyev');
    expect(screen.queryByRole('link', { name: 'Yandex Xaritada ochish' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: "Yo'l ko'rsatish" })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /taksi/ })).not.toBeInTheDocument();
  });

  it('shows the finish form right away on an accepted order, with the price field and no payment method', async () => {
    master({ 'GET /master/orders/9': { order: masterOrder() } });
    renderAt('/usta/buyurtmalar/9');
    expect(await screen.findByRole('button', { name: 'Tugatdim' })).toBeInTheDocument();
    expect(screen.queryByText("To'lov")).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Voz kechish' })).toBeInTheDocument();
    expect(screen.getByLabelText("Ish narxi, so'm")).toBeInTheDocument();
    expect(screen.getByRole('main').textContent).not.toMatch(/Jami|Ko'rik/);
    expect(screen.queryByRole('button', { name: "Yo'lga chiqdim" })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ishni boshladim' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /daqiqa/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Qabul qilaman' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rad etaman' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Smeta' })).not.toBeInTheDocument();
  });

  it('finishes with a note and a formatted materials amount', async () => {
    master({
      'GET /master/orders/9': { order: masterOrder() },
      'POST /master/orders/9/finish': () =>
        json(200, {
          order: masterOrder({
            status: 'DONE_BY_MASTER',
            finalPrice: 80000,
            materialsAmount: 25000,
            masterNote: 'Rozetka almashdi',
          }),
        }),
    });
    renderAt('/usta/buyurtmalar/9');
    await user.type(await screen.findByLabelText("Ish narxi, so'm"), '80000');
    const amount = await screen.findByLabelText("Material summasi, so'm (ixtiyoriy)");
    await user.type(amount, '25a000');
    expect(amount).toHaveDisplayValue(/^25\s000$/);
    await user.type(screen.getByLabelText('Izoh (ixtiyoriy)'), ' Rozetka almashdi ');
    await user.click(screen.getByRole('button', { name: 'Tugatdim' }));
    expect(await screen.findByText('Mijoz ishni tasdiqlashi kutilmoqda')).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/finish')[0])).toEqual({
      note: 'Rozetka almashdi',
      materialsAmount: 25000,
      amount: 80000,
    });
    expect(screen.getByText(/Ish narxi: 80.000 so'm/)).toBeInTheDocument();
    expect(screen.getByText('Holat: Usta tugatdi')).toBeInTheDocument();
    expect(screen.getByText(/Material: 25.000 so'm/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Voz kechish' })).not.toBeInTheDocument();
  });

  it('finishes with only the price when the optional fields are empty', async () => {
    master({
      'GET /master/orders/9': { order: masterOrder() },
      'POST /master/orders/9/finish': () => json(200, { order: masterOrder({ status: 'DONE_BY_MASTER' }) }),
    });
    renderAt('/usta/buyurtmalar/9');
    await user.type(await screen.findByLabelText("Ish narxi, so'm"), '60000');
    await user.click(screen.getByRole('button', { name: 'Tugatdim' }));
    await screen.findByText('Mijoz ishni tasdiqlashi kutilmoqda');
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/finish')[0])).toEqual({ amount: 60000 });
  });

  it('finishes a free warranty order without asking the price', async () => {
    master({
      'GET /master/orders/9': { order: masterOrder({ warrantyOf: 4 }) },
      'POST /master/orders/9/finish': () =>
        json(200, { order: masterOrder({ warrantyOf: 4, status: 'DONE_BY_MASTER' }) }),
    });
    renderAt('/usta/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Tugatdim' }));
    await screen.findByText('Mijoz ishni tasdiqlashi kutilmoqda');
    expect(screen.queryByLabelText("Ish narxi, so'm")).not.toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/finish')[0])).toEqual({});
  });

  it('gives the order up with a reason', async () => {
    master({
      'GET /master/orders/9': { order: masterOrder() },
      'POST /master/orders/9/release': () => new Response(null, { status: 204 }),
      [AVAILABLE]: { orders: [] },
    });
    renderAt('/usta/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Voz kechish' }));
    const dialog = screen.getByRole('dialog', { name: 'Buyurtmadan voz kechasizmi?' });
    const reason = within(dialog).getByLabelText('Voz kechish sababi');
    await user.click(within(dialog).getByRole('button', { name: 'Ha, voz kechish' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Voz kechish sababini yozing');
    await user.type(reason, 'Mashinam buzildi');
    await user.click(within(dialog).getByRole('button', { name: 'Ha, voz kechish' }));
    expect(await screen.findByRole('heading', { name: 'Yangi buyurtmalar', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/Buyurtmadan voz kechdingiz/)).toBeInTheDocument();
    expect(screen.queryByText('Ali Valiyev')).not.toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/release')[0])).toEqual({
      reason: 'Mashinam buzildi',
    });
  });

  it('refreshes the order when its status changed meanwhile', async () => {
    let order = masterOrder();
    master({
      'GET /master/orders/9': () => json(200, { order }),
      'POST /master/orders/9/finish': () => {
        order = masterOrder({ status: 'CANCELLED' });
        return json(409, { code: 'ORDER_WRONG_STATUS', message: 'Buyurtma holati o`zgargan' });
      },
    });
    renderAt('/usta/buyurtmalar/9');
    await user.type(await screen.findByLabelText("Ish narxi, so'm"), '60000');
    await user.click(screen.getByRole('button', { name: 'Tugatdim' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Buyurtma holati o'zgargan. Sahifani yangilang",
    );
    expect(await screen.findByText('Buyurtma bekor qilindi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tugatdim' })).not.toBeInTheDocument();
  });
});

describe('master profile', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  function earnings() {
    const now = new Date().toISOString();
    return {
      orders: [
        { id: 1, serviceKey: 'elektrSocket', confirmedAt: now, workAmount: 150000, materialsAmount: null },
        { id: 2, serviceKey: 'elektrLamp', confirmedAt: now, workAmount: 100000, materialsAmount: 20000 },
        { id: 3, serviceKey: 'elektrLamp', confirmedAt: '2025-01-10T10:00:00.000Z', workAmount: 90000, materialsAmount: null },
      ],
      totals: { work: 340000 },
    };
  }

  it('shows the person, the four tiles, the trades and the districts with an edit link', async () => {
    master(
      { 'GET /master/earnings': earnings() },
      masterProfile({
        categories: ['santexnika', 'eshik'],
        districtIds: [2, 12],
        rating: { average: 4.8, count: 23 },
        homeRegion: 'toshkent-viloyati',
        homeDistrict: 'chirchiq-shahri',
      }),
    );
    renderAt('/usta/profil');
    expect(await screen.findByText('Jasur Karimov')).toBeInTheDocument();
    expect(screen.getByText('+998 90 111 22 33')).toBeInTheDocument();
    expect(await screen.findByText('Faol')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Reyting' })).toHaveTextContent('23 ta baho');
    expect(await screen.findByRole('region', { name: 'Bu oy daromad' })).toHaveTextContent('250 000');
    expect(screen.getByRole('region', { name: 'Abonement' })).toHaveTextContent('kun qoldi');
    expect(screen.getByRole('region', { name: 'Bajarilgan ishlar' })).toHaveTextContent('3');
    const trades = screen.getByRole('region', { name: "Bo'limlarim" });
    expect(within(trades).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Santexnik', 'Eshik']);
    expect(within(trades).getByText('Chilonzor · Yunusobod')).toBeInTheDocument();
    expect(await within(trades).findByText('Yashash joyi: Toshkent viloyati, Chirchiq shahri')).toBeInTheDocument();
    expect(within(trades).getByRole('link', { name: "O'zgartirish" })).toHaveAttribute('href', '/usta/ariza');
    expect(screen.getByRole('link', { name: 'Profil' })).toHaveAttribute('aria-current', 'page');
  });

  it('says when the subscription is not active', async () => {
    master({}, masterProfile({ subscription: { enabled: true, until: null, active: false, daysLeft: 0 } }));
    renderAt('/usta/profil');
    expect(await screen.findByRole('region', { name: 'Abonement' })).toHaveTextContent('Faol emas');
  });

  it('keeps the settings on their own page and logs out from there', async () => {
    master({});
    const router = renderAt('/usta/profil');
    await user.click(await screen.findByRole('link', { name: /^Sozlamalar/ }));
    expect(await screen.findByRole('heading', { name: 'Sozlamalar', level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/usta/profil/sozlamalar');
    expect(screen.getByRole('link', { name: 'Profil', current: 'page' })).toBeInTheDocument();
    mockApi(fetchMock, {
      'POST /auth/logout': () => new Response(null, { status: 204 }),
      'GET /auth/me': () => json(401, { code: 'UNAUTHENTICATED', message: 'x' }),
    });
    await user.click(screen.getByRole('button', { name: 'Chiqish' }));
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeInTheDocument();
  });

  it('has no payout card form', async () => {
    master({});
    renderAt('/usta/profil');
    expect(await screen.findByRole('link', { name: "O'zgartirish" })).toBeInTheDocument();
    expect(screen.queryByLabelText("To'lov kartasi")).not.toBeInTheDocument();
  });
});

describe('when the master should come', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T09:30:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the day and window on the new order cards and in the details', async () => {
    const later = availableOrder({ timeSlot: 'SCHEDULED', visitStart: '2026-12-19T15:00:00.000Z' });
    master({ [AVAILABLE]: { orders: [later] } });
    renderAt('/usta');
    expect(await screen.findByRole('link', { name: /Rozetka/ })).toHaveTextContent(
      'Shanba, 19-dek, 20:00–21:00',
    );
    cleanup();
    master({
      [AVAILABLE]: {
        orders: [availableOrder({ timeSlot: 'SCHEDULED', visitStart: '2026-12-18T03:00:00.000Z' })],
      },
    });
    renderAt('/usta/yangi/9');
    expect(await screen.findByText('Ertaga, 08:00–10:00')).toBeInTheDocument();
  });

  it("shows the day and window in the master's list and on the order", async () => {
    const order = masterOrder({ timeSlot: 'SCHEDULED', visitStart: '2026-12-17T17:00:00.000Z' });
    master({ 'GET /master/orders': { orders: [order] }, 'GET /master/orders/9': { order } });
    renderAt('/usta/buyurtmalar');
    expect(await screen.findByRole('link', { name: /Rozetka/ })).toHaveTextContent('Bugun, 22:00–24:00');
    cleanup();
    renderAt('/usta/buyurtmalar/9');
    expect(await screen.findByText('Bugun, 22:00–24:00')).toBeInTheDocument();
  });
});

describe('the final price of the master', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  const fromOrder = (overrides: Partial<MasterOrder> = {}) =>
    masterOrder({
      serviceKey: 'elektrLine',
      ...overrides,
    });

  it('finishes an order with the final price and the materials', async () => {
    master({
      'GET /master/orders/9': { order: fromOrder() },
      'POST /master/orders/9/finish': () =>
        json(200, {
          order: fromOrder({
            status: 'DONE_BY_MASTER',
            finalPrice: 320000,
            materialsAmount: 40000,
          }),
        }),
    });
    renderAt('/usta/buyurtmalar/9');
    const price = await screen.findByLabelText("Ish narxi, so'm");
    expect(price).toHaveAccessibleDescription('Mijoz bilan kelishilgan yakuniy ish narxi. Material alohida');
    await user.type(price, '320a000');
    expect(price).toHaveDisplayValue(/^320\s000$/);
    await user.type(screen.getByLabelText("Material summasi, so'm (ixtiyoriy)"), '40000');
    await user.type(screen.getByLabelText('Izoh (ixtiyoriy)'), 'Yangi liniya, 12 metr');
    await user.click(screen.getByRole('button', { name: 'Tugatdim' }));
    expect(await screen.findByText('Mijoz ishni tasdiqlashi kutilmoqda')).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/finish')[0])).toEqual({
      note: 'Yangi liniya, 12 metr',
      materialsAmount: 40000,
      amount: 320000,
    });
    expect(screen.queryByLabelText("Ish narxi, so'm")).not.toBeInTheDocument();
  });

  it('checks the final price before sending anything', async () => {
    master({
      'GET /master/orders/9': { order: fromOrder({ serviceKey: 'elektrOther' }) },
    });
    renderAt('/usta/buyurtmalar/9');
    const price = await screen.findByLabelText("Ish narxi, so'm");
    const message = 'Ish narxini yozing: 1 000 dan 50 000 000 gacha, 1 000 ga karrali';
    await user.click(screen.getByRole('button', { name: 'Tugatdim' }));
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(price).toHaveAttribute('aria-invalid', 'true');
    expect(price).toHaveFocus();
    await user.type(price, '1500');
    expect(price).not.toHaveAttribute('aria-invalid');
    await user.click(screen.getByRole('button', { name: 'Tugatdim' }));
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    await user.clear(price);
    await user.type(price, '60000000');
    await user.click(screen.getByRole('button', { name: 'Tugatdim' }));
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    await user.clear(price);
    await user.type(price, '500');
    await user.click(screen.getByRole('button', { name: 'Tugatdim' }));
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(calls(fetchMock, 'POST', '/master/orders/9/finish')).toHaveLength(0);
  });

  it('accepts the lowest and the highest price', async () => {
    master({
      'GET /master/orders/9': { order: fromOrder({ serviceKey: 'elektrOther' }) },
      'POST /master/orders/9/finish': () => json(200, { order: fromOrder({ status: 'DONE_BY_MASTER' }) }),
    });
    renderAt('/usta/buyurtmalar/9');
    await user.type(await screen.findByLabelText("Ish narxi, so'm"), '50000000');
    await user.click(screen.getByRole('button', { name: 'Tugatdim' }));
    await screen.findByText('Mijoz ishni tasdiqlashi kutilmoqda');
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/finish')[0])).toEqual({ amount: 50000000 });
  });

  it('asks the price for a fixed price order too', async () => {
    master({
      'GET /master/orders/9': { order: masterOrder() },
    });
    renderAt('/usta/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Tugatdim' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Ish narxini yozing');
    expect(screen.getByLabelText("Ish narxi, so'm")).toHaveAccessibleDescription(
      'Mijoz bilan kelishilgan yakuniy ish narxi. Material alohida',
    );
    expect(calls(fetchMock, 'POST', '/master/orders/9/finish')).toHaveLength(0);
  });
});

describe('work photos of the master', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('adds a work photo from the camera on an accepted order and shows the thumbnails', async () => {
    let order = masterOrder({ workPhotos: [{ id: 3 }] });
    master({
      'GET /master/orders/9': () => json(200, { order }),
      'POST /master/orders/9/photos': () => {
        order = masterOrder({ workPhotos: [{ id: 3 }, { id: 4 }] });
        return json(201, { photo: { id: 4 } });
      },
    });
    renderAt('/usta/buyurtmalar/9');
    const section = await screen.findByRole('region', { name: 'Ish rasmlari' });
    expect(within(section).getByRole('img', { name: '1-ish rasmi' })).toHaveAttribute(
      'src',
      '/api/master/orders/9/photos/3',
    );
    const input = within(section).getByLabelText(/Rasm qo'shish/);
    expect(input).toHaveAttribute('accept', 'image/*');
    expect(input).toHaveAttribute('capture', 'environment');
    expect(section).toHaveTextContent('1 / 4');
    await user.upload(input, photoFile('ish.jpg'));
    expect(await within(section).findByRole('img', { name: '2-ish rasmi' })).toHaveAttribute(
      'src',
      '/api/master/orders/9/photos/4',
    );
    const upload = calls(fetchMock, 'POST', '/master/orders/9/photos')[0];
    expect(new Headers(upload.headers).get('Content-Type')).toBe('image/jpeg');
    const link = within(section).getByRole('link', { name: '1-ish rasmini kattaroq ochish' });
    expect(link).toHaveAttribute('href', '/api/master/orders/9/photos/3');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('refuses a file that is not a picture and stops at 4 photos', async () => {
    let order = masterOrder({ workPhotos: [{ id: 1 }, { id: 2 }, { id: 3 }] });
    master({ 'GET /master/orders/9': () => json(200, { order }) });
    renderAt('/usta/buyurtmalar/9');
    const section = await screen.findByRole('region', { name: 'Ish rasmlari' });
    await userEvent
      .setup({ applyAccept: false })
      .upload(within(section).getByLabelText(/Rasm qo'shish/), photoFile('a.pdf', 'application/pdf'));
    expect(within(section).getByRole('alert')).toHaveTextContent('Faqat JPG, PNG yoki WEBP rasm yuklang');
    expect(calls(fetchMock, 'POST', '/master/orders/9/photos')).toHaveLength(0);
    order = masterOrder({ workPhotos: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }] });
    cleanup();
    renderAt('/usta/buyurtmalar/9');
    const full = await screen.findByRole('region', { name: 'Ish rasmlari' });
    expect(within(full).getByLabelText(/Rasm qo'shish/)).toBeDisabled();
    expect(full).toHaveTextContent('4 / 4');
  });

  it('adds no photo once the work is finished', async () => {
    master({ 'GET /master/orders/9': { order: masterOrder({ status: 'DONE_BY_MASTER' }) } });
    renderAt('/usta/buyurtmalar/9');
    await screen.findByText('Mijoz ishni tasdiqlashi kutilmoqda');
    expect(screen.queryByRole('region', { name: 'Ish rasmlari' })).not.toBeInTheDocument();
    cleanup();
    master({
      'GET /master/orders/9': { order: masterOrder({ status: 'DONE_BY_MASTER', workPhotos: [{ id: 3 }] }) },
    });
    renderAt('/usta/buyurtmalar/9');
    const section = await screen.findByRole('region', { name: 'Ish rasmlari' });
    expect(within(section).getByRole('img', { name: '1-ish rasmi' })).toBeInTheDocument();
    expect(within(section).queryByLabelText(/Rasm qo'shish/)).not.toBeInTheDocument();
  });
});
