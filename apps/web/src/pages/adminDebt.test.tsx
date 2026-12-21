import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import type { MasterPayments } from '../admin/hooks';
import {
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

const jasur = { id: 2, fullName: 'Jasur Karimov', phone: '+998901112233' };
const bobur = { id: 3, fullName: 'Bobur Aliyev', phone: '+998907778899' };

function admin(handlers: Record<string, Handler | unknown>) {
  mockApi(fetchMock, handlers, adminUser);
}

function plain(text: string | null | undefined): string {
  return (text ?? '').replace(/ /g, ' ');
}

describe('assigning while a master is over the debt limit', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('keeps a master over the limit readable but not choosable', async () => {
    admin({
      'GET /admin/orders/9': { order: adminOrderDetail() },
      'GET /admin/orders/9/candidates': {
        masters: [
          { ...jasur, active: 1, debtBlocked: true },
          { ...bobur, active: 0, debtBlocked: false },
        ],
      },
    });
    renderAt('/admin/buyurtmalar/9');
    const blocked = await screen.findByRole('listitem', { name: 'Jasur Karimov' });
    expect(blocked).toHaveTextContent('Qarzi chegaradan oshgan');
    expect(blocked).toHaveTextContent('Faol buyurtmalari: 1');
    expect(blocked.querySelector('svg')).not.toBeNull();
    const button = within(blocked).getByRole('button', { name: 'Belgilash: Jasur Karimov' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription('Qarzi chegaradan oshgan');
    await user.click(button);
    expect(calls(fetchMock, 'POST', '/admin/orders/9/assign')).toHaveLength(0);

    const free = screen.getByRole('listitem', { name: 'Bobur Aliyev' });
    expect(free).not.toHaveTextContent('Qarzi chegaradan oshgan');
    expect(within(free).getByRole('button', { name: 'Belgilash: Bobur Aliyev' })).toBeEnabled();
  });

  it('shows the refusal and reloads the candidates when the debt grew meanwhile', async () => {
    let debtBlocked = false;
    admin({
      'GET /admin/orders/9': { order: adminOrderDetail() },
      'GET /admin/orders/9/candidates': () => json(200, { masters: [{ ...jasur, active: 1, debtBlocked }] }),
      'POST /admin/orders/9/assign': () => {
        debtBlocked = true;
        return json(409, { code: 'MASTER_DEBT_LIMIT', message: 'x' });
      },
    });
    renderAt('/admin/buyurtmalar/9');
    await user.click(await screen.findByRole('button', { name: 'Belgilash: Jasur Karimov' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ustaning platforma oldidagi qarzi chegaradan oshgan',
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Belgilash: Jasur Karimov' })).toBeDisabled(),
    );
    expect(screen.getByRole('listitem', { name: 'Jasur Karimov' })).toHaveTextContent(
      'Qarzi chegaradan oshgan',
    );
  });
});

describe('the debt limit on the payments page', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  const order = {
    id: 12,
    serviceKey: 'elektrSocket',
    confirmedAt: '2026-12-18T10:00:00.000Z',
    workAmount: 78000,
    platformFee: 12000,
    feePaidAt: null,
  };

  const debts: MasterPayments[] = [
    { master: jasur, unpaidTotal: 312000, limit: 300000, blocked: true, orders: [order] },
    { master: bobur, unpaidTotal: 21000, limit: 300000, blocked: false, orders: [{ ...order, id: 8 }] },
  ];

  it('marks the master over the limit and shows the limit once', async () => {
    admin({ 'GET /admin/payments?unpaid=1': { masters: debts } });
    renderAt('/admin/hisob-kitob');
    const blocked = await screen.findByRole('article', { name: 'Jasur Karimov' });
    const chip = within(blocked).getByText('Chegaradan oshgan');
    expect(chip.querySelector('svg')).not.toBeNull();
    expect(
      within(screen.getByRole('article', { name: 'Bobur Aliyev' })).queryByText('Chegaradan oshgan'),
    ).not.toBeInTheDocument();
    const limits = screen.getAllByText(/Qarz chegarasi:/);
    expect(limits).toHaveLength(1);
    expect(plain(limits[0].textContent)).toBe(
      "Qarz chegarasi: 300 000 so'm. Oshsa, usta yangi buyurtma ololmaydi",
    );
  });

  it('shows no limit line when nobody owes a share', async () => {
    admin({ 'GET /admin/payments?unpaid=1': { masters: [] } });
    renderAt('/admin/hisob-kitob');
    expect(await screen.findByText("To'lanmagan ulush yo'q")).toBeInTheDocument();
    expect(screen.queryByText(/Qarz chegarasi:/)).not.toBeInTheDocument();
  });
});

describe('what the customer says they paid, on the admin order', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  function confirmed(paidAmount: number | null, materialsAmount: number | null = 40000) {
    admin({
      'GET /admin/orders/9': {
        order: adminOrderDetail({
          status: 'CONFIRMED',
          master: jasur,
          total: 60000,
          materialsAmount,
          paidAmount,
        }),
      },
    });
    renderAt('/admin/buyurtmalar/9');
  }

  it('shows the paid amount without a warning when it matches the total plus materials', async () => {
    confirmed(100000);
    const row = await screen.findByText(/Mijoz to'lagan:/);
    expect(plain(row.textContent)).toBe("Mijoz to'lagan: 100 000 so'm");
    expect(screen.queryByText(/Kutilgandan/)).not.toBeInTheDocument();
  });

  it('warns with the difference when the customer paid more than expected', async () => {
    confirmed(140000);
    const warning = await screen.findByText(/Kutilgandan/);
    expect(plain(warning.textContent)).toBe("Kutilgandan 40 000 so'm ko'p");
    expect(warning.querySelector('svg')).not.toBeNull();
  });

  it('counts missing materials as zero', async () => {
    confirmed(60500, null);
    expect(plain((await screen.findByText(/Kutilgandan/)).textContent)).toBe("Kutilgandan 500 so'm ko'p");
  });

  it('shows no paid row when the customer left the amount empty', async () => {
    confirmed(null);
    await screen.findByRole('heading', { name: 'Buyurtma №9', level: 1 });
    expect(screen.queryByText(/Mijoz to'lagan:/)).not.toBeInTheDocument();
  });
});
