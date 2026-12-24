import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import type { AdminComplaint, SubscriptionPayment } from '../admin/hooks';
import {
  adminMaster,
  adminOrder,
  adminOrderDetail,
  adminUser,
  calls,
  json,
  mockApi,
  renderAt,
  stubFetch,
  type Handler,
} from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const ali = { id: 1, fullName: 'Ali Valiyev', phone: '+998901234567' };
const jasur = { id: 2, fullName: 'Jasur Karimov', phone: '+998901112233' };

function admin(handlers: Record<string, Handler | unknown>) {
  mockApi(fetchMock, handlers, adminUser);
}

function plain(text: string | null | undefined): string {
  return (text ?? '').replace(/ /g, ' ');
}

const overview = { customers: 3, masters: 2, pendingMasters: 0, newOrders: 1, waitingOrders: 0 };

function complaint(overrides: Partial<AdminComplaint> = {}): AdminComplaint {
  return {
    id: 4,
    kind: 'TEXT',
    orderId: 9,
    serviceKey: 'elektrSocket',
    customer: ali,
    master: jasur,
    text: 'Usta kelmadi',
    stars: null,
    createdAt: '2026-12-18T10:00:00.000Z',
    resolvedAt: null,
    ...overrides,
  };
}

describe('admin home cards for complaints and payments', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('links the open complaints and the subscriptions and counts the active ones', async () => {
    admin({ 'GET /admin/overview': { ...overview, openComplaints: 3, activeSubscriptions: 4 } });
    renderAt('/admin');
    const complaints = await screen.findByRole('link', { name: /^Shikoyatlar/ });
    expect(complaints).toHaveAttribute('href', '/admin/shikoyatlar');
    await waitFor(() => expect(complaints).toHaveTextContent('3'));
    const payments = screen.getByRole('link', { name: /^Abonementlar/ });
    expect(payments).toHaveAttribute('href', '/admin/hisob-kitob');
    expect(payments).not.toHaveTextContent("so'm");
    expect(screen.getByText('Faol abonementlar').nextElementSibling).toHaveTextContent('4');
  });
});

describe('admin complaints page', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('lists open complaints and low ratings and marks one as reviewed', async () => {
    const low = complaint({ id: 3, kind: 'LOW_RATING', orderId: 7, text: 'Kech keldi', stars: 2 });
    admin({
      'GET /admin/complaints?status=open': { complaints: [complaint(), low] },
      'POST /admin/complaints/4/resolve': () =>
        json(200, { complaint: complaint({ resolvedAt: '2026-12-19T10:00:00.000Z' }) }),
    });
    renderAt('/admin/shikoyatlar');
    expect(await screen.findByRole('heading', { name: 'Shikoyatlar', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ochiq' })).toHaveAttribute('aria-pressed', 'true');
    const items = await screen.findAllByRole('article');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Shikoyat');
    expect(items[0]).toHaveTextContent('Usta kelmadi');
    expect(items[0]).toHaveTextContent('Ali Valiyev');
    expect(items[0]).toHaveTextContent('Jasur Karimov');
    expect(within(items[0]).getByRole('link', { name: /Buyurtma №9/ })).toHaveAttribute(
      'href',
      '/admin/buyurtmalar/9',
    );
    expect(items[1]).toHaveTextContent('Past baho');
    expect(within(items[1]).getByRole('img', { name: 'Baho: 2 / 5' })).toBeInTheDocument();
    expect(items[1]).toHaveTextContent('Kech keldi');
    await user.click(within(items[0]).getByRole('button', { name: "Ko'rib chiqildi" }));
    await waitFor(() => expect(calls(fetchMock, 'POST', '/admin/complaints/4/resolve')).toHaveLength(1));
    expect(await screen.findByText("Shikoyat ko'rib chiqildi")).toBeInTheDocument();
  });

  it('switches to the reviewed complaints', async () => {
    admin({
      'GET /admin/complaints?status=open': { complaints: [] },
      'GET /admin/complaints?status=resolved': {
        complaints: [complaint({ resolvedAt: '2026-12-19T10:00:00.000Z' })],
      },
    });
    renderAt('/admin/shikoyatlar');
    expect(await screen.findByText("Shikoyat yo'q")).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: "Ko'rib chiqilgan" }));
    const item = await screen.findByRole('article');
    expect(item).toHaveTextContent("Ko'rib chiqilgan: 19-dek");
    expect(within(item).queryByRole('button', { name: "Ko'rib chiqildi" })).not.toBeInTheDocument();
  });
});

describe('admin payments page', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  const payment = (overrides: Partial<SubscriptionPayment> = {}): SubscriptionPayment => ({
    id: 5,
    master: jasur,
    amount: 100000,
    startsAt: '2026-12-20T10:00:00.000Z',
    endsAt: '2027-01-19T10:00:00.000Z',
    createdAt: '2026-12-20T10:00:00.000Z',
    ...overrides,
  });

  it('shows the month total and the subscription payments with the master, sum and period', async () => {
    admin({
      'GET /admin/payments': {
        payments: [payment(), payment({ id: 4, amount: 0, createdAt: '2026-12-01T08:00:00.000Z' })],
        monthTotal: 100000,
      },
    });
    renderAt('/admin/hisob-kitob');
    expect(await screen.findByRole('heading', { name: 'Abonementlar', level: 1 })).toBeInTheDocument();
    expect(plain((await screen.findByText('Shu oy jami')).nextElementSibling?.textContent)).toBe(
      "100 000 so'm",
    );
    const table = await screen.findByRole('table', { name: "To'lovlar tarixi" });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Usta', 'Summa', 'Muddat', 'Sana']);
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByRole('link', { name: 'Jasur Karimov' })).toHaveAttribute(
      'href',
      '/admin/ustalar/2',
    );
    expect(plain(rows[0].textContent)).toContain("100 000 so'm");
    expect(rows[0]).toHaveTextContent('20-dek, 2026 — 19-yan, 2027');
    expect(rows[1]).toHaveTextContent('Bepul');
  });

  it('shows a deleted master without a phone link', async () => {
    const gone = { id: 2, fullName: "O'chirilgan foydalanuvchi", phone: null };
    admin({ 'GET /admin/payments': { payments: [payment({ master: gone })], monthTotal: 100000 } });
    renderAt('/admin/hisob-kitob');
    const row = (await screen.findAllByRole('row'))[1];
    expect(within(row).getByText("Hisob o'chirilgan")).toBeInTheDocument();
  });

  it('says when there are no payments yet', async () => {
    admin({ 'GET /admin/payments': { payments: [], monthTotal: 0 } });
    renderAt('/admin/hisob-kitob');
    expect(await screen.findByText("Hali to'lov yo'q")).toBeInTheDocument();
  });
});

describe('ratings and warranty on the admin pages', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it("shows each master's average and count", async () => {
    admin({
      'GET /admin/masters': {
        masters: [
          adminMaster({ rating: { average: 4.5, count: 8 } }),
          adminMaster({ userId: 3, fullName: 'Bobur Aliyev' }),
        ],
      },
      'GET /admin/masters/2': { master: adminMaster({ rating: { average: 4.5, count: 8 } }) },
    });
    renderAt('/admin/ustalar');
    const cards = await screen.findAllByRole('article');
    expect(cards[0]).toHaveTextContent('4,5 · 8 ta baho');
    expect(cards[1]).toHaveTextContent("Hali baho yo'q");
    await user.click(within(cards[0]).getByRole('link', { name: 'Jasur Karimov' }));
    expect(await screen.findByRole('img', { name: 'Baho: 4,5 / 5' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: "Ma'lumot" })).toHaveTextContent('8 ta baho');
  });

  it('marks warranty orders in the list as free', async () => {
    admin({ 'GET /admin/orders': { orders: [adminOrder({ warrantyOf: 9, total: 0, status: 'NEW' })] } });
    renderAt('/admin/buyurtmalar');
    const row = await screen.findByRole('link', { name: /Rozetka/ });
    expect(row).toHaveTextContent('Kafolat');
    expect(row).toHaveTextContent('Bepul — kafolat');
  });

  it('shows the review, the warranty link and the free price on the order', async () => {
    admin({
      'GET /admin/orders/15': {
        order: adminOrderDetail({
          id: 15,
          status: 'CONFIRMED',
          warrantyOf: 9,
          total: 0,
          baseAmount: 0,
          master: jasur,
          review: { stars: 5, comment: 'Zo‘r', createdAt: '2026-12-18T10:00:00.000Z' },
        }),
      },
    });
    renderAt('/admin/buyurtmalar/15');
    const review = await screen.findByRole('region', { name: 'Mijoz bahosi' });
    expect(within(review).getByRole('img', { name: 'Baho: 5 / 5' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Asl buyurtma №9' })).toHaveAttribute(
      'href',
      '/admin/buyurtmalar/9',
    );
    expect(screen.getByText('Bepul — kafolat')).toBeInTheDocument();
  });

  it('links the warranty call from the original order', async () => {
    admin({
      'GET /admin/orders/9': { order: adminOrderDetail({ status: 'CONFIRMED', warrantyOrderId: 15 }) },
    });
    renderAt('/admin/buyurtmalar/9');
    expect(await screen.findByRole('link', { name: 'Kafolat chaqiruvi: №15' })).toHaveAttribute(
      'href',
      '/admin/buyurtmalar/15',
    );
  });
});
