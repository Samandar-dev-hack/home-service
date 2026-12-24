import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { OrderDetail } from '../orders/types';
import { bodyOf, calls, json, mockApi, orderDetail, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const DAY = 24 * 3_600_000;

const jasur = { fullName: 'Jasur Karimov', phone: '+998901112233', verified: true, payoutCard: null };

function confirmed(overrides: Partial<OrderDetail> = {}): OrderDetail {
  return orderDetail({
    status: 'CONFIRMED',
    canCancel: false,
    master: jasur,
    events: [
      { status: 'NEW', createdAt: '2026-12-16T09:05:00.000Z' },
      { status: 'CONFIRMED', createdAt: '2026-12-16T12:05:00.000Z' },
    ],
    ...overrides,
  });
}

function plain(text: string | null | undefined): string {
  return (text ?? '').replace(/ /g, ' ');
}

describe('rating the finished work', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('picks the stars from a radio group with the keyboard and sends the review', async () => {
    const reviewed = confirmed({
      review: { stars: 4, comment: 'Toza ishladi', createdAt: '2026-12-16T13:00:00.000Z' },
    });
    mockApi(fetchMock, {
      'GET /orders/9': { order: confirmed({ canReview: true }) },
      'POST /orders/9/review': () => json(201, { order: reviewed }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    const form = await screen.findByRole('region', { name: 'Ishni baholang' });
    const group = within(form).getByRole('radiogroup', { name: 'Baho' });
    const stars = within(group).getAllByRole('radio');
    expect(
      stars.map((star) => star.getAttribute('aria-label') ?? star.closest('label')?.textContent),
    ).toEqual(['1 yulduz', '2 yulduz', '3 yulduz', '4 yulduz', '5 yulduz']);
    await user.click(within(form).getByRole('button', { name: 'Bahoni yuborish' }));
    expect(within(form).getByRole('alert')).toHaveTextContent('Yulduzlardan birini tanlang');
    expect(calls(fetchMock, 'POST', '/orders/9/review')).toHaveLength(0);
    await user.click(within(group).getByRole('radio', { name: '2 yulduz' }));
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(within(group).getByRole('radio', { name: '4 yulduz' })).toBeChecked();
    await user.type(within(form).getByLabelText('Izoh (ixtiyoriy)'), '  Toza ishladi ');
    await user.click(within(form).getByRole('button', { name: 'Bahoni yuborish' }));
    await waitFor(() => expect(calls(fetchMock, 'POST', '/orders/9/review')).toHaveLength(1));
    expect(bodyOf(calls(fetchMock, 'POST', '/orders/9/review')[0])).toEqual({
      stars: 4,
      comment: 'Toza ishladi',
    });
    expect(await screen.findByText('Rahmat! Bahoingiz saqlandi')).toBeInTheDocument();
    const given = screen.getByRole('region', { name: 'Sizning bahoyingiz' });
    expect(within(given).getByRole('img', { name: 'Baho: 4 / 5' })).toBeInTheDocument();
    expect(within(given).getByText('Toza ishladi')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Ishni baholang' })).not.toBeInTheDocument();
  });

  it('sends a review without a comment', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: confirmed({ canReview: true }) },
      'POST /orders/9/review': () =>
        json(201, {
          order: confirmed({ review: { stars: 5, comment: null, createdAt: '2026-12-16T13:00:00Z' } }),
        }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    await user.click(await screen.findByRole('radio', { name: '5 yulduz' }));
    await user.click(screen.getByRole('button', { name: 'Bahoni yuborish' }));
    await waitFor(() => expect(calls(fetchMock, 'POST', '/orders/9/review')).toHaveLength(1));
    expect(bodyOf(calls(fetchMock, 'POST', '/orders/9/review')[0])).toEqual({ stars: 5 });
  });

  it('shows the server answer when the review is no longer allowed', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: confirmed({ canReview: true }) },
      'POST /orders/9/review': () =>
        json(409, {
          code: 'REVIEW_NOT_ALLOWED',
          message: "Baho faqat tasdiqlangan ishga 14 kun ichida qo'yiladi",
        }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    await user.click(await screen.findByRole('radio', { name: '3 yulduz' }));
    await user.click(screen.getByRole('button', { name: 'Bahoni yuborish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Baho faqat tasdiqlangan ishga 14 kun ichida qo'yiladi",
    );
  });

  it('offers no rating before confirmation or after the window', async () => {
    mockApi(fetchMock, { 'GET /orders/9': { order: confirmed({ canReview: false }) } });
    renderAt('/mijoz/buyurtmalar/9');
    await screen.findByRole('heading', { name: 'Buyurtma №9', level: 1 });
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  });
});

describe('complaining about an order', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('writes a complaint in a dialog and then says it was sent', async () => {
    const order = orderDetail({ status: 'ACCEPTED', master: jasur, canComplain: true });
    mockApi(fetchMock, {
      'GET /orders/9': { order },
      'POST /orders/9/complaint': () =>
        json(201, { order: { ...order, canComplain: false, complaintOpen: true } }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Shikoyat qilish' }));
    const dialog = screen.getByRole('dialog', { name: 'Shikoyat qilish' });
    const text = within(dialog).getByLabelText("Nima bo'ldi?");
    expect(text).toHaveFocus();
    expect(text).toHaveAttribute('maxLength', '500');
    await user.type(text, 'Yomon');
    await user.click(within(dialog).getByRole('button', { name: 'Yuborish' }));
    expect(calls(fetchMock, 'POST', '/orders/9/complaint')).toHaveLength(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bodyOf(calls(fetchMock, 'POST', '/orders/9/complaint')[0])).toEqual({ text: 'Yomon' });
    expect(await screen.findByText("Shikoyatingiz yuborildi. Admin ko'rib chiqadi")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Shikoyat qilish' })).not.toBeInTheDocument();
  });

  it('asks for at least 5 letters before sending', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: orderDetail({ status: 'ACCEPTED', master: jasur, canComplain: true }) },
    });
    renderAt('/mijoz/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Shikoyat qilish' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText("Nima bo'ldi?"), 'Yom');
    await user.click(within(dialog).getByRole('button', { name: 'Yuborish' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Shikoyatni 5–500 belgida yozing');
    expect(calls(fetchMock, 'POST', '/orders/9/complaint')).toHaveLength(0);
  });

  it('shows the sent note instead of the button while a complaint is open', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: confirmed({ complaintOpen: true }) },
    });
    renderAt('/mijoz/buyurtmalar/9');
    expect(await screen.findByText("Shikoyatingiz yuborildi. Admin ko'rib chiqadi")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Shikoyat qilish' })).not.toBeInTheDocument();
  });
});

describe('calling the master back under warranty', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the days left and creates a warranty order from the dialog', async () => {
    const until = new Date(Date.now() + 12 * DAY - 60_000).toISOString();
    const created = orderDetail({
      id: 15,
      status: 'ACCEPTED',
      warrantyOf: 9,
      baseAmount: 0,
      total: 0,
      description: 'Rozetka yana qizidi',
      master: jasur,
    });
    mockApi(fetchMock, {
      'GET /orders/9': { order: confirmed({ canCallWarranty: true, warrantyUntil: until }) },
      'POST /orders/9/warranty': () => json(201, { order: created }),
      'GET /orders/15': { order: created },
    });
    const router = renderAt('/mijoz/buyurtmalar/9');
    const card = await screen.findByRole('region', { name: 'Kafolat' });
    expect(card).toHaveTextContent('Kafolat: yana 12 kun');
    expect(card).toHaveTextContent(
      'Kafolat faqat ilova orqali berilgan buyurtmadagi ish uchun. Ilovadan tashqari kelishilgan ishga kafolat berilmaydi.',
    );
    await user.click(within(card).getByRole('button', { name: "Kafolat bo'yicha chaqirish" }));
    const dialog = screen.getByRole('dialog', { name: "Kafolat bo'yicha chaqirish" });
    const text = within(dialog).getByLabelText('Qanday muammo qaytdi?');
    expect(text).toHaveAttribute('maxLength', '300');
    await user.type(text, 'Abc');
    await user.click(within(dialog).getByRole('button', { name: 'Chaqirish' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Muammoni 5–300 belgida yozing');
    await user.clear(text);
    await user.type(text, 'Rozetka yana qizidi');
    await user.click(within(dialog).getByRole('button', { name: 'Chaqirish' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/mijoz/buyurtmalar/15'));
    expect(bodyOf(calls(fetchMock, 'POST', '/orders/9/warranty')[0])).toEqual({
      text: 'Rozetka yana qizidi',
    });
    expect(await screen.findByText('Kafolat chaqiruvi yuborildi. Usta bepul keladi')).toBeInTheDocument();
  });

  it('marks a warranty order, links the original and shows it as free', async () => {
    mockApi(fetchMock, {
      'GET /orders/15': {
        order: orderDetail({ id: 15, status: 'NEW', warrantyOf: 9, baseAmount: 0, total: 0 }),
      },
    });
    renderAt('/mijoz/buyurtmalar/15');
    expect(await screen.findByText('Kafolat', { ignore: 'footer *, script, style' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Asl buyurtma №9' })).toHaveAttribute(
      'href',
      '/mijoz/buyurtmalar/9',
    );
    expect(screen.getByText('Bepul — kafolat')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Narx' })).not.toBeInTheDocument();
  });

  it('links the open warranty call instead of the button', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': {
        order: confirmed({
          canCallWarranty: false,
          warrantyOrderId: 15,
          warrantyUntil: new Date(Date.now() + 5 * DAY).toISOString(),
        }),
      },
    });
    renderAt('/mijoz/buyurtmalar/9');
    const link = await screen.findByRole('link', { name: 'Kafolat chaqiruvi: №15' });
    expect(link).toHaveAttribute('href', '/mijoz/buyurtmalar/15');
    expect(screen.queryByRole('button', { name: "Kafolat bo'yicha chaqirish" })).not.toBeInTheDocument();
  });
});

describe('my orders list after the quote and under warranty', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows an approved quote as an exact price and a warranty order as free', async () => {
    mockApi(fetchMock, {
      'GET /orders': {
        orders: [
          orderDetail({
            id: 7,
            serviceKey: 'santexnikaLeak',
            category: 'santexnika',
            priceKind: 'FROM',
            baseAmount: 320000,
            total: 320000,
            status: 'DONE_BY_MASTER',
            quote: { amount: 320000, note: 'Quvur', status: 'APPROVED', sentAt: '2026-12-16T10:00:00Z' },
          }),
          orderDetail({ id: 15, warrantyOf: 9, baseAmount: 0, total: 0, status: 'ACCEPTED' }),
        ],
      },
    });
    renderAt('/mijoz/buyurtmalar');
    const quoted = await screen.findByRole('link', { name: /Quvur oqishi/ });
    expect(plain(quoted.textContent)).toContain("320 000 so'm");
    expect(plain(quoted.textContent)).not.toContain("so'mdan");
    const warranty = screen.getByRole('link', { name: /Rozetka/ });
    expect(warranty).toHaveTextContent('Kafolat');
    expect(warranty).toHaveTextContent('Bepul — kafolat');
    expect(plain(warranty.textContent)).not.toContain("0 so'm");
  });
});
