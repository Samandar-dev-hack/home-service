import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { Address } from '../orders/types';
import {
  bodyOf,
  calls,
  json,
  mockApi,
  orderDetail,
  positionAt,
  renderAt,
  stubFetch,
  stubGeolocation,
  unstubGeolocation,
} from '../testing';

vi.mock('../components/MapView', () => ({
  default: ({ onMove }: { onMove: (point: { latitude: number; longitude: number }) => void }) => (
    <button type="button" onClick={() => onMove({ latitude: 41.3111, longitude: 69.2797 })}>
      Xaritani surish
    </button>
  ),
}));

let fetchMock: Mock;

const user = userEvent.setup();

const savedAddress: Address = {
  id: 4,
  districtId: 2,
  street: 'Bunyodkor',
  house: '12',
  apartment: '5',
  landmark: null,
  latitude: null,
  longitude: null,
};

async function placeStep() {
  expect(await screen.findByRole('heading', { name: 'Manzil va vaqt', level: 2 })).toBeInTheDocument();
}

describe('order page', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T09:30:00.000Z'));
  });

  afterEach(() => {
    unstubGeolocation();
    vi.useRealTimers();
  });

  it('goes straight from the chosen service to the address and time, with no problem or photo step', async () => {
    mockApi(fetchMock, { 'GET /addresses': { addresses: [] } });
    renderAt('/mijoz/buyurtma?xizmat=elektrSocket');
    expect(
      await screen.findByRole('heading', { name: 'Rozetka yoki kalit almashtirish', level: 1 }),
    ).toBeInTheDocument();
    const steps = within(screen.getByRole('list', { name: 'Buyurtma bosqichlari' })).getAllByRole('listitem');
    expect(steps).toHaveLength(2);
    expect(steps[0]).toHaveTextContent('Xizmat');
    expect(steps[0]).toHaveTextContent('tayyor');
    expect(steps[1]).toHaveAttribute('aria-current', 'step');
    await placeStep();
    expect(screen.queryByRole('textbox', { name: /Muammo/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Rasm qo'shish/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Davom etish' })).not.toBeInTheDocument();
    expect(screen.getByText("Hid yoki uchqun bo'lsa — avval avtomatni o'chiring")).toBeInTheDocument();
    expect(screen.getByLabelText('Telefon raqam')).toHaveValue('+998 90 123 45 67');
    expect(screen.queryByRole('group', { name: "Qanday to'laysiz?" })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /^Naqd|^Karta/ })).not.toBeInTheDocument();
  });

  it('does not show the electric warning for a plumber', async () => {
    mockApi(fetchMock, { 'GET /addresses': { addresses: [] } });
    renderAt('/mijoz/buyurtma?xizmat=santexnikaTap');
    await placeStep();
    expect(screen.queryByText("Hid yoki uchqun bo'lsa — avval avtomatni o'chiring")).not.toBeInTheDocument();
  });

  it('shows no inspection fee or surcharge when the master names the price on site', async () => {
    mockApi(fetchMock, { 'GET /addresses': { addresses: [] } });
    renderAt('/mijoz/buyurtma?xizmat=elektrOther');
    await placeStep();
    const summary = screen.getByRole('complementary', { name: 'Buyurtma' });
    expect(summary).toHaveTextContent("Usta ko'rib aytadi");
    expect(summary).toHaveTextContent("Yakuniy narxni usta joyida, ishni ko'rib aytadi");
    expect(summary).toHaveTextContent("Material alohida to'lanadi");
    await user.click(screen.getByRole('switch', { name: /^Shoshilinch/ }));
    const text = screen.getByRole('main').textContent ?? '';
    expect(text).not.toMatch(/so'm|Ko'rik|30%|Jami/);
  });

  it('shows the catalog price of a fixed or from-price service without a surcharge', async () => {
    mockApi(fetchMock, { 'GET /addresses': { addresses: [] } });
    renderAt('/mijoz/buyurtma?xizmat=elektrLine');
    await placeStep();
    const summary = screen.getByRole('complementary', { name: 'Buyurtma' });
    expect(summary.textContent?.replace(/\s/g, ' ')).toContain("150 000 so'mdan");
    await user.click(screen.getByRole('switch', { name: /^Shoshilinch/ }));
    expect(summary.textContent).not.toMatch(/30%|Jami|195/);
  });

  it('highlights only the time chip that is chosen and keeps only "Tezroq" when urgent', async () => {
    mockApi(fetchMock, { 'GET /addresses': { addresses: [savedAddress] } });
    renderAt('/mijoz/buyurtma?xizmat=elektrSocket');
    await placeStep();
    const chip = (name: string | RegExp) => screen.getByRole('radio', { name }).closest('label')!;
    await user.click(screen.getByRole('radio', { name: /^Ertaga/ }));
    expect(chip(/^Ertaga/)).toHaveClass('bg-brand');
    expect(chip('Tezroq')).not.toHaveClass('bg-brand');
    expect(chip('Bugun')).not.toHaveClass('bg-brand');
    await user.click(screen.getByRole('radio', { name: '08:00–10:00' }));
    expect(chip('08:00–10:00')).toHaveClass('bg-brand');
    expect(chip('10:00–12:00')).not.toHaveClass('bg-brand');
    await user.click(screen.getByRole('switch', { name: /Shoshilinch/ }));
    expect(screen.queryByRole('radio', { name: /^Ertaga/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: "Soat oralig'i" })).not.toBeInTheDocument();
    expect(chip('Tezroq')).toHaveClass('bg-brand');
    expect(screen.getByRole('radio', { name: 'Tezroq' })).toBeChecked();
  });

  it('offers soonest, today and the next six days with weekday names, then the two-hour windows of the chosen day', async () => {
    mockApi(fetchMock, { 'GET /addresses': { addresses: [savedAddress] } });
    renderAt('/mijoz/buyurtma?xizmat=elektrSocket');
    await placeStep();
    const days = screen.getByRole('radiogroup', { name: 'Qachon kelsin?' });
    expect(days).toHaveClass('grid-cols-4');
    expect(
      within(days)
        .getAllByRole('radio')
        .map((radio) => radio.getAttribute('aria-label')),
    ).toEqual([
      'Tezroq',
      'Bugun',
      'Ertaga, Juma, 18-dek',
      'Shanba, 19-dek',
      'Yakshanba, 20-dek',
      'Dushanba, 21-dek',
      'Seshanba, 22-dek',
      'Chorshanba, 23-dek',
    ]);
    const leaf = (name: string) => screen.getByRole('radio', { name }).closest('label')!.textContent;
    expect(leaf('Bugun')).toBe('Bugun17dek');
    expect(leaf('Ertaga, Juma, 18-dek')).toBe('Ertaga18dek');
    expect(leaf('Shanba, 19-dek')).toBe('Shan19dek');
    expect(leaf('Chorshanba, 23-dek')).toBe('Chor23dek');
    expect(screen.getByRole('radio', { name: 'Tezroq' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Ertaga, Juma, 18-dek' })).not.toBeChecked();
    expect(screen.queryByRole('radiogroup', { name: "Soat oralig'i" })).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Bugun' }));
    const windows = () => screen.getByRole('radiogroup', { name: "Soat oralig'i" });
    expect(
      within(windows())
        .getAllByRole('radio')
        .map((radio) => radio.getAttribute('value')),
    ).toEqual(['14', '16', '18', '20']);
    expect(within(windows()).getByRole('radio', { name: '20:00–21:00' })).toBeInTheDocument();
    expect(screen.getByText('Ustalar 08:00 dan 21:00 gacha keladi')).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: '12:00–14:00' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Shanba, 19-dek' }));
    expect(within(windows()).getAllByRole('radio')).toHaveLength(7);
    expect(within(windows()).getAllByRole('radio')[0]).toHaveAccessibleName('08:00–10:00');

    await user.click(screen.getByRole('radio', { name: 'Tezroq' }));
    expect(screen.queryByRole('radiogroup', { name: "Soat oralig'i" })).not.toBeInTheDocument();
  });

  it('asks for a window when only a day is chosen and sends nothing until one is picked', async () => {
    const order = orderDetail({ id: 16, timeSlot: 'SCHEDULED', visitStart: '2026-12-18T03:00:00.000Z' });
    mockApi(fetchMock, {
      'GET /addresses': { addresses: [savedAddress] },
      'POST /orders': () => json(201, { order }),
      'GET /orders/16': { order },
    });
    const router = renderAt('/mijoz/buyurtma?xizmat=elektrSocket');
    await placeStep();
    await screen.findByRole('radio', { name: /Bunyodkor/ });
    await user.click(screen.getByRole('radio', { name: 'Ertaga, Juma, 18-dek' }));
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Vaqtni tanlang');
    const windows = () => screen.getByRole('radiogroup', { name: "Soat oralig'i" });
    expect(windows()).toHaveAttribute('aria-describedby', alert.id);
    expect(windows()).toHaveAttribute('aria-invalid', 'true');
    expect(calls(fetchMock, 'POST', '/orders')).toHaveLength(0);

    await user.click(screen.getByRole('radio', { name: '08:00–10:00' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(windows()).not.toHaveAttribute('aria-invalid');
    await user.click(screen.getByRole('radio', { name: 'Bugun' }));
    expect(screen.queryByRole('radio', { name: '08:00–10:00' })).not.toBeInTheDocument();
    expect(within(windows()).queryByRole('radio', { checked: true })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Vaqtni tanlang');
    expect(calls(fetchMock, 'POST', '/orders')).toHaveLength(0);

    await user.click(screen.getByRole('radio', { name: 'Ertaga, Juma, 18-dek' }));
    await user.click(screen.getByRole('radio', { name: '08:00–10:00' }));
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/mijoz/buyurtmalar/16'));
    const body = bodyOf(calls(fetchMock, 'POST', '/orders')[0]) as Record<string, unknown>;
    expect(body.timeSlot).toBe('SCHEDULED');
    expect(body.visit).toEqual({ date: '2026-12-18', startHour: 8 });
    expect(body).not.toHaveProperty('paymentMethod');
  });

  it('orders to a saved address without a description and opens the status page', async () => {
    const order = orderDetail({ id: 9 });
    mockApi(fetchMock, {
      'GET /addresses': { addresses: [savedAddress] },
      'POST /orders': () => json(201, { order }),
      'GET /orders/9': { order },
    });
    const router = renderAt('/mijoz/buyurtma?xizmat=elektrSocket');
    await placeStep();

    expect(await screen.findByRole('radio', { name: 'Chilonzor, Bunyodkor, 12, 5-xonadon' })).toBeChecked();
    expect(screen.queryByLabelText("Ko'cha yoki mahalla")).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Tezroq' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Bugun' }));
    await user.click(screen.getByRole('radio', { name: '16:00–18:00' }));
    expect(
      screen.getByRole('complementary', { name: 'Buyurtma' }).textContent?.replace(/\s/g, ' '),
    ).toContain("60 000 so'm");

    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/mijoz/buyurtmalar/9'));

    const [post] = calls(fetchMock, 'POST', '/orders');
    const body = bodyOf(post) as Record<string, unknown>;
    expect(body).toEqual({
      serviceKey: 'elektrSocket',
      urgent: false,
      timeSlot: 'SCHEDULED',
      visit: { date: '2026-12-17', startHour: 16 },
      addressId: 4,
      phone: '+998 90 123 45 67',
      clientKey: expect.any(String),
    });
    expect(String(body.clientKey).length).toBeGreaterThanOrEqual(8);
    expect(calls(fetchMock, 'POST', '/orders/9/photos')).toHaveLength(0);
    expect(await screen.findByText('Buyurtma qabul qilindi!')).toBeInTheDocument();
  });

  it('orders an urgent call to a new address and saves it', async () => {
    const order = orderDetail({ id: 11, urgent: true, timeSlot: 'ASAP' });
    mockApi(fetchMock, {
      'GET /addresses': { addresses: [] },
      'POST /orders': () => json(201, { order }),
      'GET /orders/11': { order },
    });
    const router = renderAt('/mijoz/buyurtma?xizmat=elektrSocket&shoshilinch=1');
    expect(await screen.findByRole('switch', { name: /Shoshilinch/ })).toBeChecked();
    await placeStep();

    expect(screen.getByRole('radio', { name: 'Tezroq' })).toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Bugun' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /^Ertaga/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /^Shanba/ })).not.toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Buyurtma' }).textContent).not.toMatch(/30%|78 000/);

    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Tumanni tanlang');
    await user.selectOptions(screen.getByLabelText('Tuman'), 'Chilonzor');
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    expect(screen.getByRole('alert')).toHaveTextContent("Manzilni to'liq yozing: ko'cha va uy");
    expect(calls(fetchMock, 'POST', '/orders')).toHaveLength(0);

    await user.type(screen.getByLabelText("Ko'cha yoki mahalla"), ' Bunyodkor ');
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Uy raqamini yozing');
    expect(calls(fetchMock, 'POST', '/orders')).toHaveLength(0);
    await user.type(screen.getByLabelText('Uy raqami'), '12');
    expect(screen.queryByLabelText(/Xonadon/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Mo'ljal/)).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Manzilni saqlash' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/mijoz/buyurtmalar/11'));
    expect(bodyOf(calls(fetchMock, 'POST', '/orders')[0])).toEqual({
      serviceKey: 'elektrSocket',
      urgent: true,
      timeSlot: 'ASAP',
      phone: '+998 90 123 45 67',
      address: { districtId: 2, street: 'Bunyodkor', house: '12', save: true },
      clientKey: expect.any(String),
    });
  });

  it('finds the place from the location and sends it with the order', async () => {
    const order = orderDetail({ id: 14, latitude: 41.3385, longitude: 69.2853 });
    stubGeolocation().mockImplementation(positionAt(41.3385, 69.2853));
    mockApi(fetchMock, {
      'GET /addresses': { addresses: [savedAddress] },
      'GET /geo/reverse?lat=41.3385&lon=69.2853': { districtId: 12, street: "Amir Temur shoh ko'chasi" },
      'POST /orders': () => json(201, { order }),
      'GET /orders/14': { order },
    });
    const router = renderAt('/mijoz/buyurtma?xizmat=elektrSocket');
    await placeStep();
    await user.click(await screen.findByRole('radio', { name: 'Yangi manzil' }));
    await user.click(screen.getByRole('button', { name: 'Joylashuvimni aniqlash' }));
    expect(await screen.findByText("Aniqlandi: Yunusobod, Amir Temur shoh ko'chasi")).toBeInTheDocument();
    expect(screen.getByLabelText('Uy raqami')).toHaveFocus();
    await user.type(screen.getByLabelText('Uy raqami'), '7A');
    await user.click(screen.getByRole('checkbox', { name: 'Manzilni saqlash' }));
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/mijoz/buyurtmalar/14'));
    expect((bodyOf(calls(fetchMock, 'POST', '/orders')[0]) as { address: unknown }).address).toEqual({
      districtId: 12,
      street: "Amir Temur shoh ko'chasi",
      house: '7A',
      latitude: 41.3385,
      longitude: 69.2853,
      save: false,
    });
  });

  it('lets the customer mark the home on the map and sends that place', async () => {
    const order = orderDetail({ id: 15 });
    mockApi(fetchMock, {
      'GET /addresses': { addresses: [savedAddress] },
      'GET /geo/reverse?lat=41.3111&lon=69.2797': { districtId: 2, street: "Navoiy ko'chasi" },
      'POST /orders': () => json(201, { order }),
      'GET /orders/15': { order },
    });
    renderAt('/mijoz/buyurtma?xizmat=elektrSocket');
    await placeStep();
    await user.click(await screen.findByRole('radio', { name: 'Yangi manzil' }));
    await user.click(screen.getByRole('button', { name: 'Xaritada belgilash' }));
    const dialog = await screen.findByRole('dialog', { name: 'Uyingiz joyini belgilang' });
    await user.click(await within(dialog).findByRole('button', { name: 'Xaritani surish' }));
    await user.click(within(dialog).getByRole('button', { name: 'Shu joy' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByText("Aniqlandi: Chilonzor, Navoiy ko'chasi")).toBeInTheDocument();
    await user.type(screen.getByLabelText('Uy raqami'), '5');
    await user.click(screen.getByRole('checkbox', { name: 'Manzilni saqlash' }));
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    await waitFor(() => expect(calls(fetchMock, 'POST', '/orders')).toHaveLength(1));
    expect((bodyOf(calls(fetchMock, 'POST', '/orders')[0]) as { address: unknown }).address).toMatchObject({
      districtId: 2,
      latitude: 41.3111,
      longitude: 69.2797,
    });
  });

  it('shows a lost connection and retries with the same key', async () => {
    const order = orderDetail({ id: 12 });
    let attempts = 0;
    mockApi(fetchMock, {
      'GET /addresses': { addresses: [savedAddress] },
      'POST /orders': () => {
        attempts += 1;
        if (attempts === 1) {
          throw new TypeError('Failed to fetch');
        }
        return json(201, { order });
      },
      'GET /orders/12': { order },
    });
    const router = renderAt('/mijoz/buyurtma?xizmat=elektrSocket');
    await placeStep();
    await screen.findByRole('radio', { name: /Bunyodkor/ });
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Internet yo'q. Ulanib, qayta urinib ko'ring");
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/mijoz/buyurtmalar/12'));
    const [first, second] = calls(fetchMock, 'POST', '/orders').map(
      (init) => bodyOf(init) as { clientKey: string },
    );
    expect(second.clientKey).toBe(first.clientKey);
  });

  it('sends one order even when the button is pressed twice', async () => {
    const order = orderDetail({ id: 13 });
    let release: () => void = () => undefined;
    mockApi(fetchMock, {
      'GET /addresses': { addresses: [savedAddress] },
      'POST /orders': () =>
        new Promise<Response>((resolve) => {
          release = () => resolve(json(201, { order }));
        }),
      'GET /orders/13': { order },
    });
    const router = renderAt('/mijoz/buyurtma?xizmat=elektrSocket');
    await placeStep();
    await screen.findByRole('radio', { name: /Bunyodkor/ });
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    const busy = await screen.findByRole('button', { name: 'Yuborilmoqda…' });
    expect(busy).toBeDisabled();
    await user.click(busy);
    expect(calls(fetchMock, 'POST', '/orders')).toHaveLength(1);
    release();
    await waitFor(() => expect(router.state.location.pathname).toBe('/mijoz/buyurtmalar/13'));
  });

  it('sends another phone number when the customer changes it, and asks for one when it is empty', async () => {
    const order = orderDetail({ id: 15 });
    mockApi(fetchMock, {
      'GET /addresses': { addresses: [savedAddress] },
      'POST /orders': () => json(201, { order }),
      'GET /orders/15': { order },
    });
    const router = renderAt('/mijoz/buyurtma?xizmat=elektrSocket');
    await placeStep();
    await screen.findByRole('radio', { name: /Bunyodkor/ });
    const phone = screen.getByLabelText('Telefon raqam');
    expect(phone).toHaveAttribute('type', 'tel');
    expect(phone).toHaveAttribute('autocomplete', 'tel');
    await user.clear(phone);
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    expect(screen.getByRole('alert')).toHaveTextContent("Telefon raqam noto'g'ri");
    expect(phone).toHaveAttribute('aria-invalid', 'true');
    expect(calls(fetchMock, 'POST', '/orders')).toHaveLength(0);
    await user.type(phone, '93 111 22 33');
    await user.click(screen.getByRole('button', { name: 'Buyurtma berish' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/mijoz/buyurtmalar/15'));
    expect((bodyOf(calls(fetchMock, 'POST', '/orders')[0]) as { phone: string }).phone).toBe('93 111 22 33');
  });

  it('says so when the service is not in the catalog', async () => {
    mockApi(fetchMock, { 'GET /addresses': { addresses: [] } });
    renderAt('/mijoz/buyurtma?xizmat=yoq');
    expect(await screen.findByRole('alert')).toHaveTextContent("Xizmat topilmadi. Ro'yxatdan qayta tanlang");
  });
});

describe('order page on a computer', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('keeps one submit button inside the order summary beside the form', async () => {
    mockApi(fetchMock, { 'GET /addresses': { addresses: [savedAddress] } });
    renderAt('/mijoz/buyurtma?xizmat=elektrSocket');
    await placeStep();
    const buttons = screen.getAllByRole('button', { name: 'Buyurtma berish' });
    expect(buttons).toHaveLength(1);
    const summary = screen.getByRole('complementary', { name: 'Buyurtma' });
    expect(summary).toContainElement(buttons[0]);
    expect(
      within(summary).getByText('Rozetka yoki kalit almashtirish', { ignore: 'script, style' }),
    ).toBeInTheDocument();
    expect(summary.className).toContain('lg:sticky');
  });
});
