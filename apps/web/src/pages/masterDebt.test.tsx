import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { MasterDebt, MasterProfile } from '../master/types';
import { ORDER_REFRESH_MS } from '../orders/hooks';
import {
  availableOrder,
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
const LIMIT = 300000;

function debt(amount: number): MasterDebt {
  return { amount, limit: LIMIT, blocked: amount >= LIMIT };
}

function master(handlers: Record<string, Handler | unknown>, profile: MasterProfile = masterProfile()) {
  mockApi(fetchMock, { 'GET /master/profile': { profile }, ...handlers }, masterUser);
}

function plain(text: string | null | undefined): string {
  return (text ?? '').replace(/ /g, ' ');
}

const earnings = {
  orders: [],
  totals: { work: 1400000, fees: 210000, net: 1190000, unpaidFees: 210000 },
};

describe('the platform debt on the new orders screen', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    vi.stubEnv('VITE_SUPPORT_PHONE', '+998 71 200 00 00');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('says nothing while the debt is below 70% of the limit', async () => {
    master({ [AVAILABLE]: { orders: [availableOrder()] } }, masterProfile({ debt: debt(209000) }));
    renderAt('/usta');
    expect(await screen.findByRole('link', { name: /Rozetka/ })).toBeInTheDocument();
    expect(screen.queryByText(/Platforma ulushi:/)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Qarz chegaradan oshdi/ })).not.toBeInTheDocument();
  });

  it('warns calmly from 70% of the limit and links the earnings page', async () => {
    master({ [AVAILABLE]: { orders: [availableOrder()] } }, masterProfile({ debt: debt(210000) }));
    renderAt('/usta');
    const notice = await screen.findByRole('note');
    expect(plain(notice.textContent)).toContain(
      "Platforma ulushi: 210 000 so'm to'lanmagan. 300 000 so'mga yetsa, yangi buyurtmalar to'xtaydi",
    );
    expect(notice.querySelector('svg')).not.toBeNull();
    expect(within(notice).getByRole('link', { name: 'Daromad sahifasini ochish' })).toHaveAttribute(
      'href',
      '/usta/daromad',
    );
    expect(screen.queryByRole('region', { name: /Qarz chegaradan oshdi/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Rozetka/ })).toBeInTheDocument();
  });

  it('says that new orders are paused, how to pay and whom to call once the limit is reached', async () => {
    master({ [AVAILABLE]: { orders: [] } }, masterProfile({ debt: debt(315000) }));
    renderAt('/usta');
    const notice = await screen.findByRole('region', {
      name: /Qarz chegaradan oshdi: 315\s000 so'm \/ 300\s000 so'm/,
    });
    expect(within(notice).getByRole('heading', { level: 2 })).toBeInTheDocument();
    expect(notice.querySelector('svg')).not.toBeNull();
    expect(notice).toHaveTextContent("Yangi buyurtmalar to'lagandan keyin ochiladi");
    expect(notice).toHaveTextContent("Ulushni adminga to'lang — to'lov belgilangach ro'yxat o'zi ochiladi");
    expect(notice).not.toHaveAttribute('role', 'alert');
    expect(screen.getByRole('link', { name: /Qo'ng'iroq qilish/ })).toHaveAttribute(
      'href',
      'tel:+998712000000',
    );
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(await screen.findByText("Yangi buyurtmalar to'xtatilgan")).toBeInTheDocument();
    expect(screen.queryByText("Hozircha yangi buyurtma yo'q")).not.toBeInTheDocument();
    expect(screen.queryByText("Ro'yxat har 20 soniyada o'zi yangilanadi")).not.toBeInTheDocument();
  });

  it('shows the same notice inside the wide masters panel', async () => {
    master({ [AVAILABLE]: { orders: [] } }, masterProfile({ debt: debt(300000) }));
    renderPanel('/usta');
    expect(await screen.findByRole('region', { name: /Qarz chegaradan oshdi/ })).toBeInTheDocument();
    expect(await screen.findByText("Yangi buyurtmalar to'xtatilgan")).toBeInTheDocument();
  });

  it('removes the notice by itself after the admin marks the share paid', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let profile = masterProfile({ debt: debt(300000) });
    master({
      'GET /master/profile': () => json(200, { profile }),
      [AVAILABLE]: () => json(200, { orders: profile.debt.blocked ? [] : [availableOrder()] }),
    });
    renderAt('/usta');
    expect(await screen.findByRole('region', { name: /Qarz chegaradan oshdi/ })).toBeInTheDocument();
    profile = masterProfile({ debt: debt(0) });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ORDER_REFRESH_MS);
    });
    expect(await screen.findByRole('link', { name: /Rozetka/ })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: /Qarz chegaradan oshdi/ })).not.toBeInTheDocument(),
    );
  });

  it('goes back to the list with the reason and the notice when taking is refused for the debt', async () => {
    let profile = masterProfile({ debt: debt(280000) });
    master({
      'GET /master/profile': () => json(200, { profile }),
      [AVAILABLE]: () => json(200, { orders: profile.debt.blocked ? [] : [availableOrder()] }),
      'POST /master/orders/9/take': () => {
        profile = masterProfile({ debt: debt(310000) });
        return json(409, { code: 'DEBT_LIMIT_REACHED', message: 'x' });
      },
    });
    renderAt('/usta/yangi/9');
    await user.click(await screen.findByRole('button', { name: 'Qabul qilish' }));
    expect(await screen.findByRole('heading', { name: 'Yangi buyurtmalar', level: 1 })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Platforma ulushi bo'yicha qarzingiz chegaradan oshdi. To'lagach yangi buyurtmalar ochiladi",
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('region', { name: /Qarz chegaradan oshdi: 310\s000 so'm/ }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Yangi buyurtmalar to'xtatilgan")).toBeInTheDocument();
    expect(calls(fetchMock, 'POST', '/master/orders/9/take')).toHaveLength(1);
  });
});

describe('the platform debt on the earnings page', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the limit next to the unpaid share and no notice below 70%', async () => {
    master(
      { 'GET /master/earnings': { ...earnings, totals: { ...earnings.totals, unpaidFees: 12000 } } },
      masterProfile({ debt: debt(12000) }),
    );
    renderAt('/usta/daromad');
    const totals = await screen.findByRole('list', { name: 'Jami' });
    await waitFor(() =>
      expect(plain(totals.textContent)).toContain("To'lanmagan ulush12 000 so'mChegara: 300 000 so'm"),
    );
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('repeats the warning from 70% without a link to the page itself', async () => {
    master({ 'GET /master/earnings': earnings }, masterProfile({ debt: debt(210000) }));
    renderAt('/usta/daromad');
    const notice = await screen.findByRole('note');
    expect(plain(notice.textContent)).toContain("Platforma ulushi: 210 000 so'm to'lanmagan");
    expect(within(notice).queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows the paused notice with the way to pay once the limit is reached', async () => {
    master({ 'GET /master/earnings': earnings }, masterProfile({ debt: debt(300000) }));
    renderAt('/usta/daromad');
    const notice = await screen.findByRole('region', { name: /Qarz chegaradan oshdi/ });
    expect(notice).toHaveTextContent("Ulushni adminga to'lang");
    expect(screen.getByRole('heading', { name: "Biz bilan bog'lanish", level: 2 })).toBeInTheDocument();
  });
});
