import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import {
  adminOrder,
  adminOrderDetail,
  adminUser,
  bodyOf,
  calls,
  json,
  mockApi,
  renderAt,
  stubFetch,
  type Handler,
} from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const jasur = { id: 2, fullName: 'Jasur Karimov', phone: '+998901112233' };

function admin(handlers: Record<string, Handler | unknown>) {
  mockApi(fetchMock, handlers, adminUser);
}

describe('admin home', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the order counts and links to every admin page', async () => {
    admin({
      'GET /admin/overview': {
        customers: 3,
        masters: 2,
        pendingMasters: 4,
        newOrders: 5,
        waitingOrders: 2,
        openComplaints: 0,
        unpaidFees: 0,
      },
    });
    renderAt('/admin');
    expect(await screen.findByText('Yangi buyurtmalar')).toBeInTheDocument();
    expect(screen.getByText('Yangi buyurtmalar').parentElement).toHaveTextContent('5');
    expect(screen.getByText("15 daqiqadan ko'p kutayotgan").parentElement).toHaveTextContent('2');
    const orders = screen.getByRole('link', { name: /^Buyurtmalar/ });
    expect(orders).toHaveAttribute('href', '/admin/buyurtmalar');
    expect(orders).toHaveTextContent('2');
    expect(screen.getByRole('link', { name: /Ustalar paneli/ })).toHaveAttribute(
      'href',
      'http://panel.localhost:3000/admin/ustalar',
    );
    expect(screen.getByRole('link', { name: 'Xizmatlar va narxlar' })).toHaveAttribute(
      'href',
      '/admin/xizmatlar',
    );
    expect(screen.getByRole('link', { name: 'Foydalanuvchilar' })).toHaveAttribute(
      'href',
      '/admin/foydalanuvchilar',
    );
  });

  it('shows no waiting badge when no order waits', async () => {
    admin({
      'GET /admin/overview': {
        customers: 3,
        masters: 2,
        pendingMasters: 0,
        newOrders: 1,
        waitingOrders: 0,
        openComplaints: 0,
        unpaidFees: 0,
      },
    });
    renderAt('/admin');
    await screen.findByText('Yangi buyurtmalar');
    expect(screen.getByRole('link', { name: /^Buyurtmalar/ })).not.toHaveTextContent(/\d/);
  });
});

describe('admin orders list', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('lists the orders with their details and marks the long waiting ones', async () => {
    admin({
      'GET /admin/orders': {
        orders: [
          adminOrder({ id: 12, waitingMinutes: 23 }),
          adminOrder({ id: 13, waitingMinutes: 10 }),
          adminOrder({
            id: 7,
            status: 'ACCEPTED',
            serviceKey: 'santexnikaTap',
            category: 'santexnika',
            districtId: 12,
            total: 100000,
            master: jasur,
          }),
        ],
      },
    });
    renderAt('/admin/buyurtmalar');
    expect(await screen.findByRole('heading', { name: 'Buyurtmalar', level: 1 })).toBeInTheDocument();
    const waiting = await screen.findByRole('link', { name: /№12/ });
    expect(waiting).toHaveAttribute('href', '/admin/buyurtmalar/12');
    expect(waiting).toHaveTextContent('Rozetka yoki kalit almashtirish');
    expect(waiting).toHaveTextContent('Ali Valiyev');
    expect(waiting).toHaveTextContent("Usta yo'q");
    expect(waiting).toHaveTextContent('Yangi');
    expect(waiting).toHaveTextContent('Bugun');
    expect(waiting).toHaveTextContent("60 000 so'm");
    expect(waiting).toHaveTextContent('16-dek');
    expect(waiting).toHaveTextContent('Kutmoqda 23 daq');
    await waitFor(() => expect(waiting).toHaveTextContent('Chilonzor'));
    expect(screen.getByRole('link', { name: /№13/ })).not.toHaveTextContent('Kutmoqda');
    const taken = screen.getByRole('link', { name: /№7/ });
    expect(taken).toHaveTextContent('Jasur Karimov');
    expect(taken).toHaveTextContent('Usta qabul qildi');
    expect(taken).toHaveTextContent('Yunusobod');
    expect(taken).not.toHaveTextContent('Kutmoqda');
  });

  it('groups the statuses into tabs with counts', async () => {
    const counts = { waiting: 3, new: 8, active: 14, done: 126, cancelled: 9, all: 160 };
    admin({
      'GET /admin/orders': { orders: [], counts },
      'GET /admin/orders?group=waiting': { orders: [adminOrder({ id: 12, waitingMinutes: 40 })], counts },
      'GET /admin/orders?group=active': {
        orders: [adminOrder({ id: 5, status: 'ASSIGNED', master: jasur })],
        counts,
      },
    });
    renderAt('/admin/buyurtmalar');
    expect(await screen.findByText("Bu ro'yxatda buyurtma yo'q")).toBeInTheDocument();
    const group = screen.getByRole('group', { name: "Holat bo'yicha" });
    await waitFor(() =>
      expect(
        within(group)
          .getAllByRole('button')
          .map((tab) => tab.textContent),
      ).toEqual([
        'Kutayotganlar3',
        'Yangi8',
        'Jarayonda14',
        'Yakunlangan126',
        'Bekor qilingan9',
        'Hammasi160',
      ]),
    );
    expect(screen.getByRole('button', { name: /^Hammasi/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: /Usta belgilandi/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: /^Kutayotganlar/ }));
    expect(await screen.findByRole('link', { name: /№12/ })).toHaveTextContent('Kutmoqda 40 daq');
    expect(screen.getByRole('button', { name: /^Kutayotganlar/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: /^Jarayonda/ }));
    const row = await screen.findByRole('link', { name: /№5/ });
    expect(row).toHaveTextContent('Jasur Karimov');
    expect(row).toHaveTextContent('Usta belgilandi');
    expect(calls(fetchMock, 'GET', '/admin/orders?group=active')).toHaveLength(1);
  });

  it('labels the table columns for computers without reading them twice', async () => {
    admin({ 'GET /admin/orders': { orders: [adminOrder({ id: 12 })] } });
    renderAt('/admin/buyurtmalar');
    await screen.findByRole('link', { name: /№12/ });
    const header = screen.getByText('Tuman', { ignore: 'script, style' }).parentElement!;
    expect(header).toHaveAttribute('aria-hidden', 'true');
    expect(header.className).toContain('hidden');
    expect(header.className).toContain('lg:grid');
    expect(header).toHaveTextContent('Xizmat');
    expect(header).toHaveTextContent('Holat');
  });

  it('keeps a customer out of the admin orders', async () => {
    mockApi(fetchMock, {});
    renderAt('/admin/buyurtmalar');
    expect(await screen.findByText('Assalomu alaykum, Ali Valiyev')).toBeInTheDocument();
  });
});

describe('admin order detail', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the customer, the contact phone, the address, the price and the history', async () => {
    admin({
      'GET /admin/orders/9': {
        order: adminOrderDetail({
          status: 'ACCEPTED',
          master: jasur,
          latitude: 41.3385,
          longitude: 69.2853,
          events: [
            { status: 'NEW', createdAt: '2026-12-16T09:05:00.000Z', note: null, actorRole: 'CUSTOMER' },
            { status: 'ASSIGNED', createdAt: '2026-12-16T09:25:00.000Z', note: null, actorRole: 'ADMIN' },
            { status: 'ACCEPTED', createdAt: '2026-12-16T09:30:00.000Z', note: null, actorRole: 'MASTER' },
          ],
        }),
      },
    });
    renderAt('/admin/buyurtmalar/9');
    expect(await screen.findByRole('heading', { name: 'Buyurtma №9', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+998 90 123 45 67' })).toHaveAttribute(
      'href',
      'tel:+998901234567',
    );
    expect(screen.getByRole('link', { name: '+998 93 555 66 77' })).toHaveAttribute(
      'href',
      'tel:+998935556677',
    );
    expect(screen.getByRole('link', { name: '+998 90 111 22 33' })).toHaveAttribute(
      'href',
      'tel:+998901112233',
    );
    expect(await screen.findByText('Chilonzor, Bunyodkor 12, 5-xonadon')).toBeInTheDocument();
    const map = screen.getByRole('link', { name: 'Yandex Xaritada ochish' });
    expect(map).toHaveAttribute('href', 'https://yandex.uz/maps/?pt=69.2853,41.3385&z=18&l=map');
    expect(map).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText('Rozetka uchqun chiqaryapti')).toBeInTheDocument();
    expect(screen.getByText('Jami').nextElementSibling).toHaveTextContent("60 000 so'm");
    const history = screen.getByRole('list', { name: 'Holat tarixi' });
    const steps = within(history).getAllByRole('listitem');
    expect(steps).toHaveLength(3);
    expect(steps[1]).toHaveTextContent('Usta belgilandi');
    expect(steps[1]).toHaveTextContent('Admin');
    expect(steps[1]).toHaveTextContent('14:25');
    expect(steps[2]).toHaveTextContent('Usta');
    expect(screen.queryByRole('heading', { name: 'Ustaga belgilash' })).not.toBeInTheDocument();
    expect(calls(fetchMock, 'GET', '/admin/orders/9/candidates')).toHaveLength(0);
  });

  it('shows a deleted customer and master without a phone link', async () => {
    const deleted = (id: number) => ({ id, fullName: "O'chirilgan foydalanuvchi", phone: null });
    admin({
      'GET /admin/orders/9': {
        order: adminOrderDetail({
          status: 'CONFIRMED',
          customer: deleted(1),
          master: deleted(2),
          contactPhone: null,
        }),
      },
    });
    renderAt('/admin/buyurtmalar/9');
    expect(await screen.findByRole('heading', { name: 'Buyurtma №9', level: 1 })).toBeInTheDocument();
    expect(screen.getAllByText("O'chirilgan foydalanuvchi")).toHaveLength(2);
    expect(screen.getAllByText("Hisob o'chirilgan")).toHaveLength(2);
    const links = screen.queryAllByRole('link').map((link) => link.getAttribute('href') ?? '');
    expect(links.filter((href) => href.startsWith('tel:'))).toEqual([]);
  });

  it('assigns a new order to a suitable master', async () => {
    admin({
      'GET /admin/orders/9': { order: adminOrderDetail() },
      'GET /admin/orders/9/candidates': {
        masters: [
          { ...jasur, active: 1 },
          { id: 3, fullName: 'Bobur Aliyev', phone: '+998907778899', active: 0 },
        ],
      },
      'POST /admin/orders/9/assign': () =>
        json(200, { order: adminOrderDetail({ status: 'ASSIGNED', master: jasur }) }),
    });
    renderAt('/admin/buyurtmalar/9');
    const section = await screen.findByRole('region', { name: 'Ustaga belgilash' });
    const row = await within(section).findByRole('listitem', { name: 'Jasur Karimov' });
    expect(within(row).getByRole('link', { name: '+998 90 111 22 33' })).toHaveAttribute(
      'href',
      'tel:+998901112233',
    );
    expect(row).toHaveTextContent('Faol buyurtmalari: 1');
    await user.click(within(row).getByRole('button', { name: 'Belgilash: Jasur Karimov' }));
    expect(await screen.findByText('Usta belgilandi: Jasur Karimov')).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/admin/orders/9/assign')[0])).toEqual({ masterId: 2 });
    expect(screen.queryByRole('region', { name: 'Ustaga belgilash' })).not.toBeInTheDocument();
  });

  it('says why the master could not be assigned', async () => {
    admin({
      'GET /admin/orders/9': { order: adminOrderDetail() },
      'GET /admin/orders/9/candidates': { masters: [{ ...jasur, active: 2 }] },
      'POST /admin/orders/9/assign': () =>
        json(409, { code: 'MASTER_NOT_ELIGIBLE', message: 'Bu usta bu buyurtmani ololmaydi' }),
    });
    renderAt('/admin/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Belgilash: Jasur Karimov' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Bu usta bu buyurtmani ololmaydi');
  });

  it('says when no master fits the new order', async () => {
    admin({
      'GET /admin/orders/9': { order: adminOrderDetail() },
      'GET /admin/orders/9/candidates': { masters: [] },
    });
    renderAt('/admin/buyurtmalar/9');
    expect(await screen.findByText("Hozir bu buyurtmaga mos bo'sh usta yo'q")).toBeInTheDocument();
  });

  it('cancels the order with a reason', async () => {
    admin({
      'GET /admin/orders/9': { order: adminOrderDetail({ status: 'ACCEPTED', master: jasur }) },
      'POST /admin/orders/9/cancel': (init: RequestInit | undefined) =>
        json(200, {
          order: adminOrderDetail({
            status: 'CANCELLED',
            master: jasur,
            cancelReason: (bodyOf(init!) as { reason: string }).reason,
          }),
        }),
    });
    renderAt('/admin/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Buyurtmani bekor qilish' }));
    const dialog = screen.getByRole('dialog', { name: 'Buyurtmani bekor qilasizmi?' });
    await user.click(within(dialog).getByRole('button', { name: 'Ha, bekor qilish' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Bekor qilish sababini yozing');
    expect(calls(fetchMock, 'POST', '/admin/orders/9/cancel')).toHaveLength(0);
    await user.type(within(dialog).getByLabelText('Bekor qilish sababi'), 'Mijoz javob bermayapti');
    await user.click(within(dialog).getByRole('button', { name: 'Ha, bekor qilish' }));
    expect(await screen.findByText('Sabab: Mijoz javob bermayapti')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/admin/orders/9/cancel')[0])).toEqual({
      reason: 'Mijoz javob bermayapti',
    });
    expect(screen.queryByRole('button', { name: 'Buyurtmani bekor qilish' })).not.toBeInTheDocument();
  });

  it('shows the server refusal inside the cancel dialog', async () => {
    admin({
      'GET /admin/orders/9': { order: adminOrderDetail({ status: 'DONE_BY_MASTER', master: jasur }) },
      'POST /admin/orders/9/cancel': () =>
        json(409, { code: 'ORDER_CANNOT_CANCEL', message: "Bu buyurtmani endi bekor qilib bo'lmaydi" }),
    });
    renderAt('/admin/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Buyurtmani bekor qilish' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Bekor qilish sababi'), 'Mijoz rozi emas');
    await user.click(within(dialog).getByRole('button', { name: 'Ha, bekor qilish' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      "Bu buyurtmani endi bekor qilib bo'lmaydi",
    );
  });

  it('explains the history note left when a master was rejected', async () => {
    admin({
      'GET /admin/orders/9': {
        order: adminOrderDetail({
          events: [
            { status: 'NEW', createdAt: '2026-12-17T05:00:00.000Z', note: null, actorRole: 'CUSTOMER' },
            {
              status: 'NEW',
              createdAt: '2026-12-17T06:00:00.000Z',
              note: 'master-rejected',
              actorRole: null,
            },
          ],
        }),
      },
      'GET /admin/orders/9/candidates': { masters: [] },
    });
    renderAt('/admin/buyurtmalar/9');
    expect(
      await screen.findByText("Ustaning arizasi rad etildi, buyurtma qayta yangi bo'ldi"),
    ).toBeInTheDocument();
    expect(screen.queryByText('master-rejected')).not.toBeInTheDocument();
  });

  it('shows the platform share of a confirmed order and whether it is paid', async () => {
    admin({
      'GET /admin/orders/9': {
        order: adminOrderDetail({ status: 'CONFIRMED', master: jasur, platformFee: 12000, feePaidAt: null }),
      },
    });
    renderAt('/admin/buyurtmalar/9');
    const share = await screen.findByRole('group', { name: 'Platforma ulushi' });
    expect(share).toHaveTextContent("12 000 so'm");
    expect(share).toHaveTextContent("To'lanmagan");
  });

  it('offers no cancel button for a confirmed order', async () => {
    admin({ 'GET /admin/orders/9': { order: adminOrderDetail({ status: 'CONFIRMED', master: jasur }) } });
    renderAt('/admin/buyurtmalar/9');
    await screen.findByRole('heading', { name: 'Buyurtma №9', level: 1 });
    expect(screen.queryByRole('button', { name: 'Buyurtmani bekor qilish' })).not.toBeInTheDocument();
  });

  it('says when the order does not exist', async () => {
    admin({});
    renderAt('/admin/buyurtmalar/404');
    expect(await screen.findByText('Buyurtma topilmadi')).toBeInTheDocument();
  });
});

describe('admin order quote and work photos', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the quote with its status and the work photos', async () => {
    admin({
      'GET /admin/orders/9': {
        order: adminOrderDetail({
          status: 'IN_PROGRESS',
          master: jasur,
          serviceKey: 'elektrLine',
          priceKind: 'FROM',
          baseAmount: 320000,
          total: 320000,
          quote: {
            amount: 320000,
            note: 'Yangi liniya, 12 metr',
            status: 'APPROVED',
            sentAt: '2026-12-16T10:00:00.000Z',
          },
          workPhotos: [{ id: 5 }],
        }),
      },
    });
    renderAt('/admin/buyurtmalar/9');
    const quote = await screen.findByRole('region', { name: 'Smeta' });
    const text = quote.textContent?.replace(/ /g, ' ');
    expect(text).toContain("320 000 so'm");
    expect(text).toContain('Yangi liniya, 12 metr');
    expect(text).toContain('Tasdiqlangan');
    const photos = screen.getByRole('region', { name: 'Ish rasmlari' });
    expect(within(photos).getByRole('img', { name: '1-ish rasmi' })).toHaveAttribute(
      'src',
      '/api/admin/orders/9/work-photos/5',
    );
  });

  it('shows neither block when there is no quote and no work photo', async () => {
    admin({ 'GET /admin/orders/9': { order: adminOrderDetail() } });
    renderAt('/admin/buyurtmalar/9');
    await screen.findByRole('heading', { name: 'Buyurtma №9', level: 1 });
    expect(screen.queryByRole('region', { name: 'Smeta' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Ish rasmlari' })).not.toBeInTheDocument();
  });
});
