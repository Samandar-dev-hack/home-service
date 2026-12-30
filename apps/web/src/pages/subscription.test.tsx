import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { AdminMasterDetail } from '../admin/hooks';
import type { MasterProfile, Subscription } from '../master/types';
import { ORDER_REFRESH_MS } from '../orders/hooks';
import {
  adminMaster,
  adminOrderDetail,
  adminUser,
  availableOrder,
  bodyOf,
  calls,
  json,
  masterProfile,
  masterUser,
  mockApi,
  renderAt,
  renderPanel,
  stubFetch,
  type Handler,
} from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const AVAILABLE = 'GET /master/orders/available';

const ended: Subscription = { enabled: true, until: '2026-12-20T09:00:00.000Z', active: false, daysLeft: 0 };
const soon: Subscription = { enabled: true, until: '2026-12-26T09:00:00.000Z', active: true, daysLeft: 2 };
const long: Subscription = { enabled: true, until: '2027-01-20T09:00:00.000Z', active: true, daysLeft: 27 };

function master(handlers: Record<string, Handler | unknown>, profile: MasterProfile = masterProfile()) {
  mockApi(fetchMock, { 'GET /master/profile': { profile }, ...handlers }, masterUser);
}

describe('the subscription of a master on the new orders screen', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    vi.stubEnv('VITE_SUPPORT_PHONE', '+998 71 200 00 00');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('shows a short line with the end date while the subscription runs', async () => {
    master({ [AVAILABLE]: { orders: [availableOrder()] } }, masterProfile({ subscription: long }));
    renderAt('/usta');
    expect(await screen.findByRole('link', { name: /Rozetka/ })).toBeInTheDocument();
    expect(await screen.findByText('Abonement: 20-yan gacha')).toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Abonement tugagan' })).not.toBeInTheDocument();
  });

  it('warns three days or less before the end and still lists the orders', async () => {
    master({ [AVAILABLE]: { orders: [availableOrder()] } }, masterProfile({ subscription: soon }));
    renderAt('/usta');
    const note = await screen.findByRole('note');
    expect(note).toHaveTextContent(
      "Abonement 2 kundan keyin tugaydi (26-dek). Admin bilan bog'lanib, yangilang",
    );
    expect(await screen.findByRole('link', { name: /Rozetka/ })).toBeInTheDocument();
  });

  it('shows the ended block with the contacts instead of the list and asks for no orders', async () => {
    master({ [AVAILABLE]: { orders: [availableOrder()] } }, masterProfile({ subscription: ended }));
    renderAt('/usta');
    const block = await screen.findByRole('region', { name: 'Abonement tugagan' });
    expect(block).toHaveTextContent(
      /Yangi buyurtmalarni ko'rish uchun abonementni yangilang: oyiga 69\s000 so'm\. Admin bilan bog'laning/,
    );
    expect(block).toHaveTextContent('Olgan buyurtmalaringizni oxirigacha bajarishingiz mumkin');
    expect(screen.getByRole('link', { name: /Qo'ng'iroq qilish/ })).toHaveAttribute(
      'href',
      'tel:+998712000000',
    );
    expect(screen.queryByRole('link', { name: /Rozetka/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Hozircha yangi buyurtma yo'q")).not.toBeInTheDocument();
    expect(calls(fetchMock, 'GET', '/master/orders/available')).toHaveLength(0);
  });

  it('shows the same block inside the wide masters panel', async () => {
    master({ [AVAILABLE]: { orders: [] } }, masterProfile({ subscription: ended }));
    renderPanel('/usta');
    expect(await screen.findByRole('region', { name: 'Abonement tugagan' })).toBeInTheDocument();
  });

  it('opens the list by itself once the admin switches the subscription on', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let profile = masterProfile({ subscription: ended });
    master({
      'GET /master/profile': () => json(200, { profile }),
      [AVAILABLE]: { orders: [availableOrder()] },
    });
    renderAt('/usta');
    expect(await screen.findByRole('region', { name: 'Abonement tugagan' })).toBeInTheDocument();
    profile = masterProfile({ subscription: long });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ORDER_REFRESH_MS);
    });
    expect(await screen.findByRole('link', { name: /Rozetka/ })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Abonement tugagan' })).not.toBeInTheDocument();
  });

  it('goes back to the list with the reason when taking is refused for the subscription', async () => {
    let profile = masterProfile({ subscription: soon });
    master({
      'GET /master/profile': () => json(200, { profile }),
      [AVAILABLE]: { orders: [availableOrder()] },
      'POST /master/orders/9/take': () => {
        profile = masterProfile({ subscription: ended });
        return json(409, { code: 'SUBSCRIPTION_REQUIRED', message: 'x' });
      },
    });
    renderAt('/usta/yangi/9');
    await user.click(await screen.findByRole('button', { name: 'Qabul qilish' }));
    expect(await screen.findByRole('heading', { name: 'Yangi buyurtmalar', level: 1 })).toBeInTheDocument();
    expect(
      screen.getByText("Abonementingiz faol emas. Yangi buyurtmalarni ko'rish uchun abonementni yangilang"),
    ).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Abonement tugagan' })).toBeInTheDocument();
  });
});

const jasur = { id: 2, fullName: 'Jasur Karimov', phone: '+998901112233' };
const bobur = { id: 3, fullName: 'Bobur Aliyev', phone: '+998907778899' };

describe('assigning a master without a subscription', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('keeps a master without a subscription readable but not choosable', async () => {
    mockApi(
      fetchMock,
      {
        'GET /admin/orders/9': { order: adminOrderDetail() },
        'GET /admin/orders/9/candidates': {
          masters: [
            { ...jasur, active: 1, subscriptionBlocked: true },
            { ...bobur, active: 0, subscriptionBlocked: false },
          ],
        },
      },
      adminUser,
    );
    renderAt('/admin/buyurtmalar/9');
    const blocked = await screen.findByRole('listitem', { name: 'Jasur Karimov' });
    expect(blocked).toHaveTextContent("Abonement yo'q");
    const button = within(blocked).getByRole('button', { name: 'Belgilash: Jasur Karimov' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription("Abonement yo'q");
    const free = screen.getByRole('listitem', { name: 'Bobur Aliyev' });
    expect(free).not.toHaveTextContent("Abonement yo'q");
    expect(within(free).getByRole('button', { name: 'Belgilash: Bobur Aliyev' })).toBeEnabled();
  });

  it('shows the refusal and reloads the candidates when the subscription ended meanwhile', async () => {
    let subscriptionBlocked = false;
    mockApi(
      fetchMock,
      {
        'GET /admin/orders/9': { order: adminOrderDetail() },
        'GET /admin/orders/9/candidates': () =>
          json(200, { masters: [{ ...jasur, active: 1, subscriptionBlocked }] }),
        'POST /admin/orders/9/assign': () => {
          subscriptionBlocked = true;
          return json(409, { code: 'MASTER_SUBSCRIPTION_REQUIRED', message: 'x' });
        },
      },
      adminUser,
    );
    renderAt('/admin/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Belgilash: Jasur Karimov' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ustaning abonementi faol emas');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Belgilash: Jasur Karimov' })).toBeDisabled(),
    );
  });
});

describe('the subscription on the admin master pages', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  const payment = {
    id: 7,
    amount: 150000,
    startsAt: '2026-11-20T09:00:00.000Z',
    endsAt: '2026-12-20T09:00:00.000Z',
    createdAt: '2026-11-20T09:00:00.000Z',
    createdBy: 'Admin Aka',
  };

  const detail = (overrides: Partial<AdminMasterDetail> = {}): AdminMasterDetail => ({
    ...adminMaster({ status: 'APPROVED', verifiedAt: '2026-11-18T06:00:00.000Z' }),
    subscription: ended,
    payments: [payment],
    ...overrides,
  });

  it('shows the subscription column with the end date or "Yo\'q"', async () => {
    mockApi(
      fetchMock,
      {
        'GET /admin/masters': {
          masters: [
            adminMaster({ subscription: long }),
            adminMaster({ userId: 3, fullName: 'Bobur Aliyev', subscription: ended }),
          ],
        },
      },
      adminUser,
    );
    renderAt('/admin/ustalar');
    const first = await screen.findByRole('article', { name: 'Jasur Karimov' });
    expect(within(first).getByText('Abonement').nextElementSibling).toHaveTextContent('20-yan');
    const second = screen.getByRole('article', { name: 'Bobur Aliyev' });
    expect(within(second).getByText('Abonement').nextElementSibling).toHaveTextContent("Yo'q");
  });

  it('adds one month with 69 000 filled in and shows the new end date and history', async () => {
    let master = detail();
    mockApi(
      fetchMock,
      {
        'GET /admin/masters/2': () => json(200, { master }),
        'POST /admin/masters/2/subscription': (init: RequestInit | undefined) => {
          const { amount } = bodyOf(init!) as { amount: number };
          master = detail({
            subscription: { enabled: true, until: '2027-01-23T09:00:00.000Z', active: true, daysLeft: 30 },
            payments: [
              {
                id: 8,
                amount,
                startsAt: '2026-12-24T09:00:00.000Z',
                endsAt: '2027-01-23T09:00:00.000Z',
                createdAt: '2026-12-24T09:00:00.000Z',
                createdBy: 'Admin Aka',
              },
              payment,
            ],
          });
          return json(200, { master });
        },
      },
      adminUser,
    );
    renderAt('/admin/ustalar/2');
    const section = await screen.findByRole('region', { name: 'Abonement' });
    expect(section).toHaveTextContent('Tugagan: 20-dek, 2026');
    const history = within(section).getByRole('list', { name: "To'lovlar tarixi" });
    expect(within(history).getAllByRole('listitem')).toHaveLength(1);
    expect(history).toHaveTextContent('Admin: Admin Aka');
    await user.click(within(section).getByRole('button', { name: '+1 oy' }));
    const dialog = screen.getByRole('dialog', { name: 'Abonementni 1 oyga yoqish' });
    const amount = within(dialog).getByLabelText("Summa, so'm");
    expect(amount).toHaveDisplayValue(/^69\s000$/);
    await user.clear(amount);
    await user.click(within(dialog).getByRole('button', { name: 'Yoqish' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Summani yozing: 0 dan 10');
    expect(calls(fetchMock, 'POST', '/admin/masters/2/subscription')).toHaveLength(0);
    await user.type(amount, '120000');
    await user.click(within(dialog).getByRole('button', { name: 'Yoqish' }));
    expect(await screen.findByText('Abonement yoqildi: 23-yan, 2027 gacha')).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/admin/masters/2/subscription')[0])).toEqual({ amount: 120000 });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const updated = screen.getByRole('region', { name: 'Abonement' });
    expect(updated).toHaveTextContent('Faol: 23-yan, 2027 gacha');
    expect(within(updated).getAllByRole('listitem')).toHaveLength(2);
  });

  it('allows a free month with 0 when there is no payment yet', async () => {
    mockApi(
      fetchMock,
      {
        'GET /admin/masters/2': {
          master: detail({ subscription: { enabled: true, until: null, active: false, daysLeft: 0 }, payments: [] }),
        },
        'POST /admin/masters/2/subscription': () => json(200, { master: detail({ subscription: long }) }),
      },
      adminUser,
    );
    renderAt('/admin/ustalar/2');
    const section = await screen.findByRole('region', { name: 'Abonement' });
    expect(section).toHaveTextContent("Yo'q");
    expect(section).toHaveTextContent("Hali to'lov yo'q");
    await user.click(within(section).getByRole('button', { name: '+1 oy' }));
    const amount = within(screen.getByRole('dialog')).getByLabelText("Summa, so'm");
    expect(amount).toHaveDisplayValue(/^69\s000$/);
    await user.clear(amount);
    await user.type(amount, '0');
    await user.click(screen.getByRole('button', { name: 'Yoqish' }));
    await waitFor(() => expect(calls(fetchMock, 'POST', '/admin/masters/2/subscription')).toHaveLength(1));
    expect(bodyOf(calls(fetchMock, 'POST', '/admin/masters/2/subscription')[0])).toEqual({ amount: 0 });
  });

  it('shows the server answer in the dialog when the amount is refused', async () => {
    mockApi(
      fetchMock,
      {
        'GET /admin/masters/2': { master: detail() },
        'POST /admin/masters/2/subscription': () =>
          json(400, { code: 'SUBSCRIPTION_AMOUNT_INVALID', message: 'x' }),
      },
      adminUser,
    );
    renderAt('/admin/ustalar/2');
    const section = await screen.findByRole('region', { name: 'Abonement' });
    await user.click(within(section).getByRole('button', { name: '+1 oy' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Yoqish' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Summani yozing: 0 dan 10');
    expect(within(dialog).getByLabelText("Summa, so'm")).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('the subscription switched off', () => {
  const off: Subscription = { enabled: false, until: null, active: false, daysLeft: 0 };

  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('lists new orders and shows no subscription on the master screens', async () => {
    master({ [AVAILABLE]: { orders: [availableOrder()] } }, masterProfile({ subscription: off }));
    renderAt('/usta');
    expect(await screen.findByRole('link', { name: /Rozetka/ })).toBeInTheDocument();
    expect(screen.queryByText(/Abonement/)).not.toBeInTheDocument();
  });

  it('drops the subscription tile from the master profile', async () => {
    master(
      { 'GET /master/earnings': { orders: [], totals: { work: 0 } } },
      masterProfile({ subscription: off }),
    );
    renderAt('/usta/profil');
    expect(await screen.findByRole('region', { name: 'Bu oy daromad' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Abonement' })).not.toBeInTheDocument();
  });

  it('tells future masters the platform is free for now', async () => {
    mockApi(fetchMock, { 'GET /settings': { subscriptionEnabled: false } });
    renderAt('/yordam');
    expect(await screen.findByText(/Hozircha platforma ustalar uchun bepul/)).toBeInTheDocument();
    expect(screen.queryByText(/oylik abonement/)).not.toBeInTheDocument();
  });

  it('hides the subscription count and the payments link from the admin', async () => {
    mockApi(
      fetchMock,
      {
        'GET /settings': { subscriptionEnabled: false },
        'GET /admin/overview': {
          customers: 3,
          masters: 2,
          pendingMasters: 0,
          newOrders: 1,
          waitingOrders: 0,
          openComplaints: 0,
          activeSubscriptions: 0,
          subscriptionEnabled: false,
        },
      },
      adminUser,
    );
    renderAt('/admin');
    expect(await screen.findByText('Tasdiq kutayotgan ustalar')).toBeInTheDocument();
    expect(screen.queryByText('Faol abonementlar')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Abonementlar' })).not.toBeInTheDocument();
  });
});
