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

function photoFile(name = 'pasport.jpg', type = 'image/jpeg'): File {
  return new File(['x'], name, { type });
}

describe('master application', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('asks a new master to apply and sends the application', async () => {
    let profile = masterProfile({
      status: 'PENDING',
      categories: [],
      districtIds: [],
      about: '',
      documents: [],
      appliedAt: null,
    });
    mockApi(
      fetchMock,
      {
        'GET /master/profile': () => json(200, { profile }),
        'POST /master/documents': () => {
          profile = { ...profile, documents: [{ id: 4 }] };
          return json(201, { document: { id: 4 } });
        },
        'PUT /master/profile': (init: RequestInit | undefined) => {
          profile = {
            ...profile,
            ...(bodyOf(init!) as Partial<MasterProfile>),
            appliedAt: '2026-12-17T08:00:00.000Z',
          };
          return json(200, { profile });
        },
      },
      masterUser,
    );
    renderAt('/usta');
    expect(await screen.findByRole('heading', { name: 'Usta arizasi', level: 1 })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Arizani yuborish' }));
    expect(screen.getByRole('alert')).toHaveTextContent("Kamida bitta bo'limni tanlang");
    expect(calls(fetchMock, 'PUT', '/master/profile')).toHaveLength(0);

    await user.click(screen.getByRole('checkbox', { name: /Elektrik/ }));
    await user.click(screen.getByRole('button', { name: 'Arizani yuborish' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Kamida bitta tumanni tanlang');

    await user.click(await screen.findByRole('checkbox', { name: 'Chilonzor' }));
    await user.click(screen.getByRole('checkbox', { name: 'Yunusobod' }));
    await user.click(screen.getByRole('button', { name: 'Arizani yuborish' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Kamida bitta hujjat rasmini yuklang');

    await user.upload(screen.getByLabelText(/Hujjat rasmini qo'shish/), photoFile());
    expect(await screen.findByText('1-hujjat')).toBeInTheDocument();
    const upload = calls(fetchMock, 'POST', '/master/documents')[0];
    expect(new Headers(upload.headers).get('Content-Type')).toBe('image/jpeg');

    await user.type(screen.getByLabelText("O'zingiz haqingizda"), '  10 yil tajriba  ');
    await user.click(screen.getByRole('button', { name: 'Arizani yuborish' }));

    expect(await screen.findByRole('heading', { name: 'Ariza yuborildi', level: 1 })).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'PUT', '/master/profile')[0])).toEqual({
      categories: ['elektr'],
      districtIds: [2, 12],
      about: '10 yil tajriba',
    });
    expect(screen.getByText(/Hujjatlaringiz tekshirilmoqda/)).toBeInTheDocument();
  });

  it('refuses a document that is not a picture and deletes an uploaded one', async () => {
    let profile = masterProfile({ status: 'PENDING', documents: [{ id: 1 }, { id: 2 }], appliedAt: null });
    mockApi(
      fetchMock,
      {
        'GET /master/profile': () => json(200, { profile }),
        'DELETE /master/documents/2': () => {
          profile = { ...profile, documents: [{ id: 1 }] };
          return new Response(null, { status: 204 });
        },
      },
      masterUser,
    );
    renderAt('/usta/ariza');
    expect(await screen.findByText('2-hujjat')).toBeInTheDocument();
    await userEvent
      .setup({ applyAccept: false })
      .upload(screen.getByLabelText(/Hujjat rasmini qo'shish/), photoFile('a.pdf', 'application/pdf'));
    expect(screen.getByRole('alert')).toHaveTextContent('Faqat JPG, PNG yoki WEBP rasm yuklang');
    expect(calls(fetchMock, 'POST', '/master/documents')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: "2-hujjatni o'chirish" }));
    await waitFor(() => expect(screen.queryByText('2-hujjat')).not.toBeInTheDocument());
    expect(calls(fetchMock, 'DELETE', '/master/documents/2')).toHaveLength(1);
  });

  it('shows the sent application while it is being checked', async () => {
    master(
      {},
      masterProfile({ status: 'PENDING', categories: ['elektr', 'santexnika'], districtIds: [2, 12] }),
    );
    renderAt('/usta');
    expect(await screen.findByRole('heading', { name: 'Ariza yuborildi', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/Hujjatlaringiz tekshirilmoqda/)).toBeInTheDocument();
    expect(screen.getByText('Elektrik, Santexnik')).toBeInTheDocument();
    expect(await screen.findByText('Chilonzor, Yunusobod')).toBeInTheDocument();
    expect(screen.getByText('10 yillik tajriba')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Arizani tahrirlash' })).toHaveAttribute('href', '/usta/ariza');
    expect(calls(fetchMock, 'GET', '/master/orders/available')).toHaveLength(0);
  });

  it('offers a rejected master to apply again', async () => {
    master({}, masterProfile({ status: 'REJECTED' }));
    renderAt('/usta');
    expect(await screen.findByRole('heading', { name: 'Ariza rad etildi', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Qayta ariza berish' })).toHaveAttribute('href', '/usta/ariza');
  });

  it('fills the form with the sent application when editing it', async () => {
    master({}, masterProfile({ status: 'PENDING', categories: ['santexnika'], districtIds: [12] }));
    renderAt('/usta/ariza');
    expect(await screen.findByRole('checkbox', { name: /Santexnik/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Elektrik/ })).not.toBeChecked();
    expect(await screen.findByRole('checkbox', { name: 'Yunusobod' })).toBeChecked();
    expect(screen.getByLabelText("O'zingiz haqingizda")).toHaveValue('10 yillik tajriba');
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
          availableOrder({ id: 9, urgent: true, total: 78000, distanceKm: null }),
          availableOrder({ id: 7, serviceKey: 'elektrLamp', total: 100000, districtId: 12, distanceKm: 12 }),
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
    expect(first.textContent?.replace(/ /g, ' ')).toContain("78 000 so'm");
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
    expect(await screen.findByRole('heading', { name: 'Ariza yuborildi', level: 1 })).toBeInTheDocument();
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

  it('lists the taken orders', async () => {
    master({
      'GET /master/orders': {
        orders: [masterOrder({ status: 'ON_THE_WAY' }), masterOrder({ id: 4, status: 'CONFIRMED' })],
      },
    });
    renderAt('/usta/buyurtmalar');
    expect(
      await screen.findByRole('heading', { name: 'Mening buyurtmalarim', level: 1 }),
    ).toBeInTheDocument();
    const links = await screen.findAllByRole('link', { name: /Rozetka/ });
    expect(links[0]).toHaveAttribute('href', '/usta/buyurtmalar/9');
    expect(links[0]).toHaveTextContent("Usta yo'lda");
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

  it('sets off with the chosen arrival time, then starts the work', async () => {
    master({
      'GET /master/orders/9': { order: masterOrder() },
      'POST /master/orders/9/on-the-way': () =>
        json(200, { order: masterOrder({ status: 'ON_THE_WAY', etaMinutes: 30 }) }),
      'POST /master/orders/9/start': () => json(200, { order: masterOrder({ status: 'IN_PROGRESS' }) }),
    });
    renderAt('/usta/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: "Yo'lga chiqdim" }));
    expect(screen.getByRole('alert')).toHaveTextContent('Necha daqiqada yetib borishingizni tanlang');
    expect(calls(fetchMock, 'POST', '/master/orders/9/on-the-way')).toHaveLength(0);
    await user.click(screen.getByRole('radio', { name: '30 daqiqa' }));
    await user.click(screen.getByRole('button', { name: "Yo'lga chiqdim" }));
    expect(await screen.findByRole('button', { name: 'Ishni boshladim' })).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/on-the-way')[0])).toEqual({ etaMinutes: 30 });
    expect(screen.getByText("Holat: Usta yo'lda")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Voz kechish' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ishni boshladim' }));
    expect(await screen.findByRole('button', { name: 'Tugatdim' })).toBeInTheDocument();
    expect(calls(fetchMock, 'POST', '/master/orders/9/start')[0].body).toBeUndefined();
  });

  it('finishes with a note and a formatted materials amount', async () => {
    master({
      'GET /master/orders/9': { order: masterOrder({ status: 'IN_PROGRESS' }) },
      'POST /master/orders/9/finish': () =>
        json(200, {
          order: masterOrder({
            status: 'DONE_BY_MASTER',
            materialsAmount: 25000,
            masterNote: 'Rozetka almashdi',
          }),
        }),
    });
    renderAt('/usta/buyurtmalar/9');
    const amount = await screen.findByLabelText("Material summasi, so'm (ixtiyoriy)");
    await user.type(amount, '25a000');
    expect(amount).toHaveValue('25 000');
    await user.type(screen.getByLabelText('Izoh (ixtiyoriy)'), ' Rozetka almashdi ');
    await user.click(screen.getByRole('button', { name: 'Tugatdim' }));
    expect(await screen.findByText('Mijoz ishni tasdiqlashi kutilmoqda')).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/finish')[0])).toEqual({
      note: 'Rozetka almashdi',
      materialsAmount: 25000,
    });
    expect(screen.getByText(/Material: 25.000 so'm/)).toBeInTheDocument();
  });

  it('finishes without the optional fields', async () => {
    master({
      'GET /master/orders/9': { order: masterOrder({ status: 'IN_PROGRESS' }) },
      'POST /master/orders/9/finish': () => json(200, { order: masterOrder({ status: 'DONE_BY_MASTER' }) }),
    });
    renderAt('/usta/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Tugatdim' }));
    await screen.findByText('Mijoz ishni tasdiqlashi kutilmoqda');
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

  it('marks an order the admin assigned in the list', async () => {
    master({
      'GET /master/orders': { orders: [masterOrder({ status: 'ASSIGNED' }), masterOrder({ id: 4 })] },
    });
    renderAt('/usta/buyurtmalar');
    const links = await screen.findAllByRole('link', { name: /Rozetka/ });
    expect(links[0]).toHaveTextContent('Admin sizga belgiladi');
    expect(links[1]).not.toHaveTextContent('Admin sizga belgiladi');
  });

  it('accepts an order the admin assigned', async () => {
    master({
      'GET /master/orders/9': {
        order: masterOrder({
          status: 'ASSIGNED',
          addressText: null,
          latitude: null,
          longitude: null,
          customer: { fullName: 'Ali Valiyev', phone: null },
        }),
      },
      'POST /master/orders/9/accept': () => json(200, { order: masterOrder({ status: 'ACCEPTED' }) }),
    });
    renderAt('/usta/buyurtmalar/9');
    expect(await screen.findByText('Admin sizga belgiladi')).toBeInTheDocument();
    expect(
      screen.getByText("Aniq manzil va mijoz telefoni qabul qilgandan keyin ko'rinadi"),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /qo'ng'iroq/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/null/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: "Yo'lga chiqdim" })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Qabul qilaman' }));
    expect(await screen.findByRole('button', { name: "Yo'lga chiqdim" })).toBeInTheDocument();
    expect(calls(fetchMock, 'POST', '/master/orders/9/accept')).toHaveLength(1);
    expect(screen.queryByText('Admin sizga belgiladi')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /qo'ng'iroq/ })).toHaveAttribute('href', 'tel:+998901234567');
  });

  it('declines an assigned order without a reason and goes back to the list', async () => {
    master({
      'GET /master/orders/9': { order: masterOrder({ status: 'ASSIGNED' }) },
      'POST /master/orders/9/decline': () => new Response(null, { status: 204 }),
      'GET /master/orders': { orders: [] },
    });
    renderAt('/usta/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Rad etaman' }));
    const dialog = screen.getByRole('dialog', { name: 'Buyurtmani rad etasizmi?' });
    await user.click(within(dialog).getByRole('button', { name: 'Ha, rad etaman' }));
    expect(
      await screen.findByRole('heading', { name: 'Mening buyurtmalarim', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Buyurtmani rad etdingiz')).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/decline')[0])).toEqual({});
  });

  it('sends the decline reason when one is written', async () => {
    master({
      'GET /master/orders/9': { order: masterOrder({ status: 'ASSIGNED' }) },
      'POST /master/orders/9/decline': () => new Response(null, { status: 204 }),
      'GET /master/orders': { orders: [] },
    });
    renderAt('/usta/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Rad etaman' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Sabab (ixtiyoriy)'), ' Uzoqdaman ');
    await user.click(within(dialog).getByRole('button', { name: 'Ha, rad etaman' }));
    await screen.findByRole('heading', { name: 'Mening buyurtmalarim', level: 1 });
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/decline')[0])).toEqual({ reason: 'Uzoqdaman' });
  });

  it('refreshes the order when its status changed meanwhile', async () => {
    let order = masterOrder({ status: 'ON_THE_WAY' });
    master({
      'GET /master/orders/9': () => json(200, { order }),
      'POST /master/orders/9/start': () => {
        order = masterOrder({ status: 'CANCELLED' });
        return json(409, { code: 'ORDER_WRONG_STATUS', message: 'Buyurtma holati o`zgargan' });
      },
    });
    renderAt('/usta/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Ishni boshladim' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Buyurtma holati o'zgargan. Sahifani yangilang",
    );
    expect(await screen.findByText('Buyurtma bekor qilindi')).toBeInTheDocument();
  });
});

describe('master profile', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the name, phone, sections and districts with an edit link', async () => {
    master({}, masterProfile({ categories: ['santexnika'], districtIds: [2, 12] }));
    renderAt('/usta/profil');
    expect(await screen.findByText('Jasur Karimov')).toBeInTheDocument();
    expect(screen.getByText('+998 90 111 22 33')).toBeInTheDocument();
    expect(await screen.findByText('Santexnik')).toBeInTheDocument();
    expect(await screen.findByText('Chilonzor, Yunusobod')).toBeInTheDocument();
    expect(screen.getByText('Tasdiqlangan')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Arizani tahrirlash' })).toHaveAttribute('href', '/usta/ariza');
    expect(screen.getByRole('link', { name: 'Profil' })).toHaveAttribute('aria-current', 'page');
  });

  it('logs out to the login page', async () => {
    master({});
    renderAt('/usta/profil');
    await screen.findByText('Jasur Karimov');
    mockApi(fetchMock, {
      'POST /auth/logout': () => new Response(null, { status: 204 }),
      'GET /auth/me': () => json(401, { code: 'UNAUTHENTICATED', message: 'x' }),
    });
    await user.click(screen.getByRole('button', { name: 'Chiqish' }));
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeInTheDocument();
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
      'Shanba, 19-dek, 20:00–22:00',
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

describe('the quote of the master', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  const onTheWay = (overrides: Partial<MasterOrder> = {}) =>
    masterOrder({
      status: 'ON_THE_WAY',
      etaMinutes: 20,
      serviceKey: 'elektrLine',
      priceKind: 'FROM',
      baseAmount: 150000,
      total: 150000,
      ...overrides,
    });

  const sent: MasterOrder['quote'] = {
    amount: 320000,
    note: 'Yangi liniya, 12 metr',
    status: 'SENT',
    sentAt: '2026-12-16T10:00:00.000Z',
  };

  it('sends a quote for a FROM order and keeps the start hidden until the customer approves', async () => {
    master({
      'GET /master/orders/9': { order: onTheWay() },
      'POST /master/orders/9/quote': () => json(200, { order: onTheWay({ quote: sent }) }),
    });
    renderAt('/usta/buyurtmalar/9');
    const card = await screen.findByRole('region', { name: 'Smeta' });
    expect(screen.queryByRole('button', { name: 'Ishni boshladim' })).not.toBeInTheDocument();
    expect(screen.getByText(/Mijoz smetani tasdiqlagach/)).toBeInTheDocument();
    const amount = within(card).getByLabelText("Ish haqi, so'm");
    await user.type(amount, '320a000');
    expect(amount).toHaveValue('320 000');
    await user.type(within(card).getByLabelText('Tavsif'), '  Yangi liniya, 12 metr  ');
    await user.click(within(card).getByRole('button', { name: 'Smetani yuborish' }));
    expect(await screen.findByText('Mijoz javobini kutmoqda')).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/quote')[0])).toEqual({
      amount: 320000,
      note: 'Yangi liniya, 12 metr',
    });
    expect(screen.getByRole('region', { name: 'Smeta' })).toHaveTextContent('Yangi liniya, 12 metr');
    expect(screen.getByRole('button', { name: "O'zgartirish" })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ishni boshladim' })).not.toBeInTheDocument();
  });

  it('checks the amount and the description before sending', async () => {
    master({
      'GET /master/orders/9': { order: onTheWay({ priceKind: 'ON_SITE', serviceKey: 'elektrOther' }) },
    });
    renderAt('/usta/buyurtmalar/9');
    const card = await screen.findByRole('region', { name: 'Smeta' });
    const message = "Smeta noto'g'ri: narx 1 000 dan 50 000 000 gacha, 1 000 ga karrali, tavsif 3–300 belgi";
    await user.click(within(card).getByRole('button', { name: 'Smetani yuborish' }));
    expect(within(card).getByRole('alert')).toHaveTextContent(message);
    await user.type(within(card).getByLabelText("Ish haqi, so'm"), '1500');
    await user.type(within(card).getByLabelText('Tavsif'), 'Kabel almashtirish');
    await user.click(within(card).getByRole('button', { name: 'Smetani yuborish' }));
    expect(within(card).getByRole('alert')).toHaveTextContent(message);
    expect(within(card).getByLabelText("Ish haqi, so'm")).toHaveAttribute('aria-invalid', 'true');
    expect(calls(fetchMock, 'POST', '/master/orders/9/quote')).toHaveLength(0);
  });

  it('changes a sent quote while the customer has not answered', async () => {
    master({
      'GET /master/orders/9': { order: onTheWay({ quote: sent }) },
      'POST /master/orders/9/quote': () =>
        json(200, {
          order: onTheWay({ quote: { ...sent, amount: 280000, sentAt: '2026-12-16T10:05:00.000Z' } }),
        }),
    });
    renderAt('/usta/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: "O'zgartirish" }));
    const card = screen.getByRole('region', { name: 'Smeta' });
    const amount = within(card).getByLabelText("Ish haqi, so'm");
    expect(amount).toHaveValue('320 000');
    expect(amount).toHaveFocus();
    expect(within(card).getByLabelText('Tavsif')).toHaveValue('Yangi liniya, 12 metr');
    await user.clear(amount);
    await user.type(amount, '280000');
    await user.click(within(card).getByRole('button', { name: 'Smetani yuborish' }));
    await waitFor(() => expect(calls(fetchMock, 'POST', '/master/orders/9/quote')).toHaveLength(1));
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/quote')[0])).toEqual({
      amount: 280000,
      note: 'Yangi liniya, 12 metr',
    });
    expect(await screen.findByRole('button', { name: "O'zgartirish" })).toBeInTheDocument();
  });

  it('starts the work once the quote is approved', async () => {
    master({
      'GET /master/orders/9': {
        order: onTheWay({ quote: { ...sent, status: 'APPROVED' }, baseAmount: 320000, total: 320000 }),
      },
    });
    renderAt('/usta/buyurtmalar/9');
    expect(await screen.findByRole('button', { name: 'Ishni boshladim' })).toBeInTheDocument();
    expect(screen.getByText('Mijoz smetani tasdiqladi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: "O'zgartirish" })).not.toBeInTheDocument();
  });

  it('asks no quote for a fixed price', async () => {
    master({ 'GET /master/orders/9': { order: masterOrder({ status: 'ON_THE_WAY' }) } });
    renderAt('/usta/buyurtmalar/9');
    expect(await screen.findByRole('button', { name: 'Ishni boshladim' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Smeta' })).not.toBeInTheDocument();
  });
});

describe('work photos of the master', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('adds a work photo from the camera while working and shows the thumbnails', async () => {
    let order = masterOrder({ status: 'IN_PROGRESS', workPhotos: [{ id: 3 }] });
    master({
      'GET /master/orders/9': () => json(200, { order }),
      'POST /master/orders/9/photos': () => {
        order = masterOrder({ status: 'IN_PROGRESS', workPhotos: [{ id: 3 }, { id: 4 }] });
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
    let order = masterOrder({ status: 'IN_PROGRESS', workPhotos: [{ id: 1 }, { id: 2 }, { id: 3 }] });
    master({ 'GET /master/orders/9': () => json(200, { order }) });
    renderAt('/usta/buyurtmalar/9');
    const section = await screen.findByRole('region', { name: 'Ish rasmlari' });
    await userEvent
      .setup({ applyAccept: false })
      .upload(within(section).getByLabelText(/Rasm qo'shish/), photoFile('a.pdf', 'application/pdf'));
    expect(within(section).getByRole('alert')).toHaveTextContent('Faqat JPG, PNG yoki WEBP rasm yuklang');
    expect(calls(fetchMock, 'POST', '/master/orders/9/photos')).toHaveLength(0);
    order = masterOrder({ status: 'IN_PROGRESS', workPhotos: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }] });
    cleanup();
    renderAt('/usta/buyurtmalar/9');
    const full = await screen.findByRole('region', { name: 'Ish rasmlari' });
    expect(within(full).getByLabelText(/Rasm qo'shish/)).toBeDisabled();
    expect(full).toHaveTextContent('4 / 4');
  });

  it('shows no work photo section before the work starts', async () => {
    master({ 'GET /master/orders/9': { order: masterOrder({ status: 'ON_THE_WAY' }) } });
    renderAt('/usta/buyurtmalar/9');
    await screen.findByRole('button', { name: 'Ishni boshladim' });
    expect(screen.queryByRole('region', { name: 'Ish rasmlari' })).not.toBeInTheDocument();
  });
});
