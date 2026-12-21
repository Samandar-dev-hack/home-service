import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import type { AdminComplaint, MasterPayments } from '../admin/hooks';
import {
  adminMaster,
  adminOrder,
  adminOrderDetail,
  adminUser,
  calls,
  json,
  mockApi,
  renderAt,
  renderPanel,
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

  it('links the open complaints and the unpaid platform fees', async () => {
    admin({ 'GET /admin/overview': { ...overview, openComplaints: 3, unpaidFees: 69000 } });
    renderAt('/admin');
    const complaints = await screen.findByRole('link', { name: /^Shikoyatlar/ });
    expect(complaints).toHaveAttribute('href', '/admin/shikoyatlar');
    await waitFor(() => expect(complaints).toHaveTextContent('3'));
    const payments = screen.getByRole('link', { name: /^Hisob-kitob/ });
    expect(payments).toHaveAttribute('href', '/admin/hisob-kitob');
    expect(plain(payments.textContent)).toContain("69 000 so'm");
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

  const debts: MasterPayments[] = [
    {
      master: jasur,
      unpaidTotal: 21000,
      limit: 300000,
      blocked: false,
      orders: [
        {
          id: 12,
          serviceKey: 'elektrSocket',
          confirmedAt: '2026-12-18T10:00:00.000Z',
          workAmount: 78000,
          platformFee: 12000,
          feePaidAt: null,
        },
        {
          id: 8,
          serviceKey: 'elektrSocket',
          confirmedAt: '2026-12-17T10:00:00.000Z',
          workAmount: 60000,
          platformFee: 9000,
          feePaidAt: null,
        },
      ],
    },
  ];

  it('shows the debt per master, opens the orders and marks one paid', async () => {
    admin({
      'GET /admin/payments?unpaid=1': { masters: debts },
      'POST /admin/orders/12/fee-paid': () =>
        json(200, { order: { id: 12, platformFee: 12000, feePaidAt: '2026-12-19T10:00:00.000Z' } }),
    });
    renderAt('/admin/hisob-kitob');
    expect(await screen.findByRole('heading', { name: 'Hisob-kitob', level: 1 })).toBeInTheDocument();
    const card = await screen.findByRole('article', { name: 'Jasur Karimov' });
    expect(plain(card.textContent)).toContain("Qarz: 21 000 so'm");
    const toggle = within(card).getByRole('button', { name: 'Buyurtmalar (2)' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(card).queryByText('Buyurtma №12')).not.toBeInTheDocument();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const rows = within(card).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Buyurtma №12');
    expect(plain(rows[0].textContent)).toContain("Ulush: 12 000 so'm");
    await user.click(within(rows[0]).getByRole('button', { name: "№12 ulushi to'landi" }));
    await waitFor(() => expect(calls(fetchMock, 'POST', '/admin/orders/12/fee-paid')).toHaveLength(1));
    expect(await screen.findByText("№12 ulushi to'landi deb belgilandi")).toBeInTheDocument();
  });

  it('shows a deleted master without a phone link', async () => {
    const gone = { id: 2, fullName: "O'chirilgan foydalanuvchi", phone: null };
    admin({ 'GET /admin/payments?unpaid=1': { masters: [{ ...debts[0], master: gone }] } });
    renderAt('/admin/hisob-kitob');
    const card = await screen.findByRole('article', { name: "O'chirilgan foydalanuvchi" });
    expect(within(card).getByText("Hisob o'chirilgan")).toBeInTheDocument();
    expect(within(card).queryAllByRole('link')).toEqual([]);
  });

  it('says when no master owes a fee', async () => {
    admin({ 'GET /admin/payments?unpaid=1': { masters: [] } });
    renderAt('/admin/hisob-kitob');
    expect(await screen.findByText("To'lanmagan ulush yo'q")).toBeInTheDocument();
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
    renderPanel('/admin/ustalar');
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
