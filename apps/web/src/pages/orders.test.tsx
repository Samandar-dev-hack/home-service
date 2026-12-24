import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { ORDER_REFRESH_MS } from '../orders/hooks';
import type { OrderDetail } from '../orders/types';
import { bodyOf, calls, json, mockApi, orderDetail, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

function events(...statuses: OrderDetail['status'][]): OrderDetail['events'] {
  return statuses.map((status) => ({ status, createdAt: '2026-12-16T09:05:00.000Z' }));
}

describe('my orders', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('lists orders as cards with service, status, date and the final price once known', async () => {
    mockApi(fetchMock, {
      'GET /orders': {
        orders: [
          orderDetail({ id: 9, status: 'ACCEPTED', urgent: true }),
          orderDetail({
            id: 7,
            serviceKey: 'santexnikaLeak',
            category: 'santexnika',
            status: 'CONFIRMED',
            finalPrice: 120000,
          }),
        ],
      },
    });
    renderAt('/mijoz/buyurtmalar');
    expect(await screen.findByRole('heading', { name: 'Buyurtmalarim', level: 1 })).toBeInTheDocument();
    expect(document.title).toBe('Buyurtmalarim · Home Service');
    const first = await screen.findByRole('link', { name: /Rozetka yoki kalit almashtirish/ });
    expect(first).toHaveAttribute('href', '/mijoz/buyurtmalar/9');
    expect(first).toHaveTextContent('Usta qabul qildi');
    expect(first).toHaveTextContent('Shoshilinch');
    expect(first).toHaveTextContent('16-dek, 2026');
    expect(first).not.toHaveTextContent("so'm");
    const second = screen.getByRole('link', { name: /Quvur oqishi/ });
    expect(second).toHaveAttribute('href', '/mijoz/buyurtmalar/7');
    expect(second).toHaveTextContent('Tasdiqlandi');
    expect(second.textContent?.replace(/\s/g, ' ')).toContain("120 000 so'm");
  });

  it('invites to choose a service when there are no orders', async () => {
    mockApi(fetchMock, { 'GET /orders': { orders: [] } });
    renderAt('/mijoz/buyurtmalar');
    expect(await screen.findByText("Hali buyurtma yo'q")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xizmat tanlash' })).toHaveAttribute('href', '/mijoz');
  });
});

describe('order status page', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the timeline with finished steps and the current one', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': {
        order: orderDetail({
          status: 'ACCEPTED',
          events: events('NEW', 'ACCEPTED'),
          master: { fullName: 'Jasur Karimov', phone: '+998901112233', verified: false },
        }),
      },
    });
    renderAt('/mijoz/buyurtmalar/9');
    expect(await screen.findByRole('heading', { name: 'Buyurtma №9', level: 1 })).toBeInTheDocument();
    const steps = within(screen.getByRole('list', { name: 'Holat tarixi' })).getAllByRole('listitem');
    expect(steps.map((step) => step.textContent?.replace(/\d\d:\d\d/, ''))).toEqual([
      'Yangi, tayyor',
      'Usta qabul qildi',
      'Usta tugatdi',
      'Tasdiqlandi',
    ]);
    expect(steps[1]).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('Jasur Karimov')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Ustaga qo'ng'iroq qilish" })).toHaveAttribute(
      'href',
      'tel:+998901112233',
    );
    expect(screen.queryByText('Ustaning kartasi')).not.toBeInTheDocument();
    expect(screen.queryByText('Karta raqamini usta aytadi')).not.toBeInTheDocument();
    expect(screen.queryByRole('status', { name: "Usta yo'lda" })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buyurtmani bekor qilish' })).toBeInTheDocument();
  });

  it('shows no price before the master names it, the address, problem and photos', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': {
        order: orderDetail({ urgent: true, photos: [{ id: 1 }, { id: 2 }] }),
      },
    });
    renderAt('/mijoz/buyurtmalar/9');
    expect(await screen.findByText("Yakuniy narxni usta joyida, ishni ko'rib aytadi")).toBeInTheDocument();
    expect(screen.getByRole('main').textContent).not.toMatch(/so'm|30%|Jami/);
    expect(await screen.findByText('Chilonzor, Bunyodkor 12, 5-xonadon')).toBeInTheDocument();
    expect(screen.getByText('Rozetka uchqun chiqaryapti')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '1-rasm' })).toHaveAttribute('src', '/api/orders/9/photos/1');
    expect(screen.getByRole('img', { name: '2-rasm' })).toHaveAttribute('src', '/api/orders/9/photos/2');
    expect(screen.queryByRole('link', { name: /Xaritada ochish/ })).not.toBeInTheDocument();
  });

  it('opens the place on the map when the order has a location', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: orderDetail({ latitude: 41.3385, longitude: 69.2853 }) },
    });
    renderAt('/mijoz/buyurtmalar/9');
    const link = await screen.findByRole('link', { name: /Xaritada ochish/ });
    expect(link).toHaveAttribute('href', 'https://yandex.uz/maps/?pt=69.2853,41.3385&z=18&l=map');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('cancels with a reason from the dialog', async () => {
    const cancelled = orderDetail({
      status: 'CANCELLED',
      events: events('NEW', 'CANCELLED'),
      cancelReason: 'Muammo o`zi hal bo`ldi',
      canCancel: false,
    });
    mockApi(fetchMock, {
      'GET /orders/9': { order: orderDetail() },
      'POST /orders/9/cancel': () => json(200, { order: cancelled }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Buyurtmani bekor qilish' }));
    const dialog = screen.getByRole('dialog', { name: 'Buyurtmani bekor qilasizmi?' });
    const reason = within(dialog).getByLabelText('Bekor qilish sababi');
    expect(reason).toHaveFocus();
    await user.type(reason, 'ok');
    await user.click(within(dialog).getByRole('button', { name: 'Ha, bekor qilish' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Bekor qilish sababini yozing');
    expect(calls(fetchMock, 'POST', '/orders/9/cancel')).toHaveLength(0);
    await user.clear(reason);
    await user.type(reason, 'Muammo o`zi hal bo`ldi');
    await user.click(within(dialog).getByRole('button', { name: 'Ha, bekor qilish' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bodyOf(calls(fetchMock, 'POST', '/orders/9/cancel')[0])).toEqual({
      reason: 'Muammo o`zi hal bo`ldi',
    });
    expect(screen.getAllByText('Bekor qilindi').length).toBeGreaterThan(0);
    expect(screen.getByText('Sabab: Muammo o`zi hal bo`ldi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buyurtmani bekor qilish' })).not.toBeInTheDocument();
  });

  it('closes the cancel dialog with Escape and keeps the order', async () => {
    mockApi(fetchMock, { 'GET /orders/9': { order: orderDetail() } });
    renderAt('/mijoz/buyurtmalar/9');
    const open = await screen.findByRole('button', { name: 'Buyurtmani bekor qilish' });
    await user.click(open);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(open).toHaveFocus();
  });

  it('shows the server reason when cancelling is refused', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: orderDetail() },
      'POST /orders/9/cancel': () =>
        json(409, {
          code: 'ORDER_CANNOT_CANCEL',
          message: "Bu buyurtmani endi bekor qilib bo'lmaydi. Admin bilan bog'laning",
        }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Buyurtmani bekor qilish' }));
    await user.type(screen.getByLabelText('Bekor qilish sababi'), 'Boshqa usta topdim');
    await user.click(screen.getByRole('button', { name: 'Ha, bekor qilish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Bu buyurtmani endi bekor qilib bo'lmaydi.");
  });

  it('says the order is not found', async () => {
    mockApi(fetchMock, {});
    renderAt('/mijoz/buyurtmalar/99');
    expect(await screen.findByText('Buyurtma topilmadi')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buyurtmalarim' })).toHaveAttribute('href', '/mijoz/buyurtmalar');
  });

  it('refreshes the order every 20 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let status: OrderDetail['status'] = 'NEW';
    mockApi(fetchMock, { 'GET /orders/9': () => json(200, { order: orderDetail({ status }) }) });
    renderAt('/mijoz/buyurtmalar/9');
    await screen.findByRole('heading', { name: 'Buyurtma №9', level: 1 });
    expect(ORDER_REFRESH_MS).toBe(20_000);
    status = 'ACCEPTED';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ORDER_REFRESH_MS);
    });
    await waitFor(() => expect(calls(fetchMock, 'GET', '/orders/9').length).toBeGreaterThanOrEqual(2));
    await waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Holat tarixi' })).getAllByRole('listitem')[1],
      ).toHaveAttribute('aria-current', 'step'),
    );
  });
});

describe('confirming the finished work', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the materials and the note of the master and confirms the work', async () => {
    const done = orderDetail({
      status: 'DONE_BY_MASTER',
      events: events('NEW', 'ACCEPTED', 'DONE_BY_MASTER'),
      master: { fullName: 'Jasur Karimov', phone: '+998901112233', verified: false },
      canCancel: false,
      canConfirm: true,
      materialsAmount: 25000,
      masterNote: 'Rozetka almashtirildi',
    });
    mockApi(fetchMock, {
      'GET /orders/9': { order: done },
      'POST /orders/9/confirm': () =>
        json(200, {
          order: {
            ...done,
            status: 'CONFIRMED',
            canConfirm: false,
            events: [...done.events, { status: 'CONFIRMED', createdAt: '2026-12-16T11:00:00.000Z' }],
          },
        }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    expect((await screen.findByText(/Material: /)).textContent?.replace(/ /g, ' ')).toBe(
      "Material: 25 000 so'm",
    );
    expect(screen.getByText('Rozetka almashtirildi')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ish bajarildi — tasdiqlayman' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Ishni tasdiqlaysizmi?' })).getByRole('button', {
        name: 'Tasdiqlash',
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Ish bajarildi — tasdiqlayman' })).not.toBeInTheDocument(),
    );
    expect(calls(fetchMock, 'POST', '/orders/9/confirm')).toHaveLength(1);
    expect(screen.getByText('Rahmat! Ish tasdiqlandi')).toBeInTheDocument();
  });

  it('has no confirm button before the master finishes', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: orderDetail({ status: 'ACCEPTED' }) },
    });
    renderAt('/mijoz/buyurtmalar/9');
    await screen.findByRole('heading', { name: 'Buyurtma №9', level: 1 });
    expect(screen.queryByRole('button', { name: 'Ish bajarildi — tasdiqlayman' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Material: /)).not.toBeInTheDocument();
  });

  it('shows the error when confirming fails', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': {
        order: orderDetail({ status: 'DONE_BY_MASTER', canCancel: false, canConfirm: true }),
      },
      'POST /orders/9/confirm': () =>
        json(409, { code: 'ORDER_WRONG_STATUS', message: "Buyurtma holati o'zgargan. Sahifani yangilang" }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Ish bajarildi — tasdiqlayman' }));
    const dialog = screen.getByRole('dialog', { name: 'Ishni tasdiqlaysizmi?' });
    await user.click(within(dialog).getByRole('button', { name: 'Tasdiqlash' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent("Buyurtma holati o'zgargan");
    expect(within(dialog).getByRole('textbox')).not.toHaveAttribute('aria-invalid');
  });
});

describe('when the master comes', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T09:30:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the chosen day and window on each card of my orders', async () => {
    mockApi(fetchMock, {
      'GET /orders': {
        orders: [
          orderDetail({ id: 9, timeSlot: 'SCHEDULED', visitStart: '2026-12-18T03:00:00.000Z' }),
          orderDetail({ id: 7, timeSlot: 'ASAP' }),
        ],
      },
    });
    renderAt('/mijoz/buyurtmalar');
    const links = await screen.findAllByRole('link', { name: /Rozetka/ });
    expect(links[0]).toHaveTextContent('Ertaga, 08:00–10:00');
    expect(links[1]).toHaveTextContent('Tezroq');
  });

  it('shows the window on the status page, and the old label of an older order', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': {
        order: orderDetail({ timeSlot: 'SCHEDULED', visitStart: '2026-12-19T15:00:00.000Z' }),
      },
      'GET /orders/8': { order: orderDetail({ id: 8, timeSlot: 'TOMORROW' }) },
    });
    renderAt('/mijoz/buyurtmalar/9');
    expect(await screen.findByText('Shanba, 19-dek, 20:00–22:00')).toBeInTheDocument();
    cleanup();
    renderAt('/mijoz/buyurtmalar/8');
    expect(await screen.findByText('Ertaga')).toBeInTheDocument();
  });
});

describe('work photos for the customer', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the work photos of the master', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': {
        order: orderDetail({ status: 'DONE_BY_MASTER', workPhotos: [{ id: 3 }, { id: 4 }] }),
      },
    });
    renderAt('/mijoz/buyurtmalar/9');
    const section = await screen.findByRole('region', { name: 'Ish rasmlari' });
    expect(within(section).getByRole('img', { name: '2-ish rasmi' })).toHaveAttribute(
      'src',
      '/api/orders/9/work-photos/4',
    );
    expect(within(section).getByRole('link', { name: '1-ish rasmini kattaroq ochish' })).toHaveAttribute(
      'href',
      '/api/orders/9/work-photos/3',
    );
    expect(screen.queryByLabelText(/Rasm qo'shish/)).not.toBeInTheDocument();
  });
});

describe('final price', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the price the master wrote once the work is done, and no card or payment method', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': {
        order: orderDetail({
          status: 'DONE_BY_MASTER',
          finalPrice: 180000,
          canConfirm: true,
          events: events('NEW', 'ACCEPTED', 'DONE_BY_MASTER'),
          master: { fullName: 'Jasur Karimov', phone: '+998901112233', verified: false },
        }),
      },
    });
    renderAt('/mijoz/buyurtmalar/9');
    const report = await screen.findByRole('region', { name: 'Usta hisoboti' });
    expect(report.textContent?.replace(/\s/g, ' ')).toContain("Ish narxi: 180 000 so'm");
    expect(screen.queryByText("Yakuniy narxni usta joyida, ishni ko'rib aytadi")).not.toBeInTheDocument();
    expect(screen.queryByText('Ustaning kartasi')).not.toBeInTheDocument();
    expect(screen.queryByText(/Naqd|Karta/)).not.toBeInTheDocument();
  });
});
