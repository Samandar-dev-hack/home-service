import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { adminMaster, adminUser, calls, json, mockApi, renderAt, stubFetch, stubWidth } from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const ALL = 'GET /admin/masters';

const jasur = adminMaster({
  status: 'APPROVED',
  verifiedAt: '2026-12-18T06:00:00.000Z',
  activeOrders: 2,
  rating: { average: 4.8, count: 12 },
});
const bobur = adminMaster({
  userId: 3,
  fullName: 'Bobur Aliyev',
  phone: '+998935556677',
  status: 'PENDING',
  categories: ['santexnika'],
  districtIds: [1, 2, 3, 12],
});

function admin(handlers: Record<string, unknown>) {
  mockApi(fetchMock, handlers, adminUser);
}

describe('masters list on a wide screen', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    stubWidth(1280);
  });

  it('shows the masters in a table with a caption and column headers', async () => {
    admin({ [ALL]: { masters: [jasur, bobur] } });
    renderAt('/admin/ustalar');
    const table = await screen.findByRole('table', { name: "Ustalar ro'yxati" });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Ism',
      'Telefon',
      "Bo'lim",
      'Tumanlar',
      'Holat',
      'Baho',
      'Faol buyurtmalar',
      'Abonement',
      'Tekshirilgan',
    ]);
    for (const header of within(table).getAllByRole('columnheader')) {
      expect(header).toHaveAttribute('scope', 'col');
    }
    const row = within(table).getByRole('row', { name: /Jasur Karimov/ });
    expect(within(row).getByRole('rowheader')).toHaveTextContent('Jasur Karimov');
    expect(within(row).getByRole('link', { name: 'Jasur Karimov' })).toHaveAttribute(
      'href',
      '/admin/ustalar/2',
    );
    expect(within(row).getByRole('link', { name: '+998 90 111 22 33' })).toHaveAttribute(
      'href',
      'tel:+998901112233',
    );
    expect(within(row).getByText('Elektrik, Santexnik')).toBeInTheDocument();
    expect(await within(row).findByText('Chilonzor, Yunusobod')).toBeInTheDocument();
    expect(within(row).getByText('Faol')).toBeInTheDocument();
    expect(within(row).getByText('4,8 · 12 ta baho')).toBeInTheDocument();
    expect(within(row).getAllByRole('cell')[5]).toHaveTextContent('2');
    expect(within(row).getByText('18-dek, 2026')).toBeInTheDocument();
  });

  it('says when a master is not verified, has no rating, and shortens a long district list', async () => {
    admin({ [ALL]: { masters: [bobur] } });
    renderAt('/admin/ustalar');
    const row = await screen.findByRole('row', { name: /Bobur Aliyev/ });
    expect(within(row).getByText('Kutmoqda')).toBeInTheDocument();
    expect(within(row).getByText('Tekshirilmagan')).toBeInTheDocument();
    expect(within(row).getByText("Hali baho yo'q")).toBeInTheDocument();
    expect(await within(row).findByText('Bektemir, Chilonzor')).toBeInTheDocument();
    expect(within(row).getByText('+2')).toHaveAttribute('title', 'Mirobod, Yunusobod');
  });

  it('counts the masters and links to the new master form', async () => {
    admin({ [ALL]: { masters: [jasur, bobur] } });
    renderAt('/admin/ustalar');
    expect(await screen.findByText('2 ta usta')).toBeInTheDocument();
    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: 'Yangi usta' })).toHaveAttribute(
      'href',
      '/admin/ustalar/yangi',
    );
  });

  it('opens the master when the name is followed', async () => {
    admin({ [ALL]: { masters: [jasur] }, 'GET /admin/masters/2': { master: jasur } });
    const router = renderAt('/admin/ustalar');
    await user.click(await screen.findByRole('link', { name: 'Jasur Karimov' }));
    expect(router.state.location.pathname).toBe('/admin/ustalar/2');
    expect(await screen.findByRole('heading', { name: 'Jasur Karimov', level: 1 })).toBeInTheDocument();
  });
});

describe('masters list filters', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows cards instead of the table on a narrow screen', async () => {
    stubWidth(390);
    admin({ [ALL]: { masters: [jasur] } });
    renderAt('/admin/ustalar');
    const card = await screen.findByRole('article', { name: 'Jasur Karimov' });
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Jasur Karimov' })).toHaveAttribute(
      'href',
      '/admin/ustalar/2',
    );
    expect(within(card).getByRole('link', { name: '+998 90 111 22 33' })).toBeInTheDocument();
    expect(within(card).getByText('Faol')).toBeInTheDocument();
    expect(within(card).getByText('Elektrik, Santexnik')).toBeInTheDocument();
    expect(within(card).getByText('18-dek, 2026')).toBeInTheDocument();
  });

  it('offers all the statuses and keeps the chosen one in the address', async () => {
    admin({
      [ALL]: { masters: [jasur, bobur] },
      'GET /admin/masters?status=SUSPENDED': {
        masters: [adminMaster({ userId: 4, fullName: 'Sardor Usmonov', status: 'SUSPENDED' })],
      },
    });
    const router = renderAt('/admin/ustalar');
    const group = await screen.findByRole('group', { name: "Holat bo'yicha" });
    expect(
      within(group)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Hammasi', 'Kutmoqda', 'Faol', 'Rad etilgan', "To'xtatilgan"]);
    expect(within(group).getByRole('button', { name: 'Hammasi' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(group).getByRole('button', { name: "To'xtatilgan" }));
    expect(await screen.findByRole('article', { name: 'Sardor Usmonov' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Jasur Karimov' })).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('?status=SUSPENDED');
    expect(within(group).getByRole('button', { name: "To'xtatilgan" })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(group).getByRole('button', { name: 'Hammasi' }));
    expect(await screen.findByRole('article', { name: 'Jasur Karimov' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  it('reads the status and the search text from the address', async () => {
    admin({ 'GET /admin/masters?status=APPROVED&q=jas': { masters: [jasur] } });
    renderAt('/admin/ustalar?status=APPROVED&q=jas');
    expect(await screen.findByRole('article', { name: 'Jasur Karimov' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Ism yoki telefon' })).toHaveValue('jas');
    expect(screen.getByRole('button', { name: 'Faol' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('ignores an unknown status in the address', async () => {
    admin({ [ALL]: { masters: [jasur] } });
    renderAt('/admin/ustalar?status=DELETED');
    expect(await screen.findByRole('article', { name: 'Jasur Karimov' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hammasi' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('searches once the typing stops and keeps the text in the address', async () => {
    admin({
      [ALL]: { masters: [jasur, bobur] },
      'GET /admin/masters?q=bob': { masters: [bobur] },
    });
    const router = renderAt('/admin/ustalar');
    await screen.findByRole('article', { name: 'Jasur Karimov' });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const typing = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await typing.type(screen.getByRole('searchbox', { name: 'Ism yoki telefon' }), ' bob ');
    expect(calls(fetchMock, 'GET', '/admin/masters?q=bob')).toHaveLength(0);
    await act(() => vi.advanceTimersByTimeAsync(400));
    await waitFor(() =>
      expect(screen.queryByRole('article', { name: 'Jasur Karimov' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('article', { name: 'Bobur Aliyev' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?q=bob');
    expect(calls(fetchMock, 'GET', '/admin/masters?q=bob')).toHaveLength(1);
    expect(calls(fetchMock, 'GET', '/admin/masters?q=b')).toHaveLength(0);
    expect(calls(fetchMock, 'GET', '/admin/masters?q=bo')).toHaveLength(0);
  });

  it('searches at once when the form is sent and keeps the status', async () => {
    admin({
      'GET /admin/masters?status=PENDING': { masters: [bobur] },
      'GET /admin/masters?status=PENDING&q=93+555': { masters: [bobur] },
    });
    const router = renderAt('/admin/ustalar?status=PENDING');
    await screen.findByRole('article', { name: 'Bobur Aliyev' });
    await user.type(screen.getByRole('searchbox', { name: 'Ism yoki telefon' }), '93 555{Enter}');
    await waitFor(() => expect(router.state.location.search).toBe('?status=PENDING&q=93+555'));
    await waitFor(() =>
      expect(calls(fetchMock, 'GET', '/admin/masters?status=PENDING&q=93+555')).toHaveLength(1),
    );
  });

  it('says when the list is empty and when the search found nobody', async () => {
    admin({ [ALL]: { masters: [] }, 'GET /admin/masters?q=xyz': { masters: [] } });
    const first = renderAt('/admin/ustalar');
    expect(await screen.findByText("Bu ro'yxatda usta yo'q")).toBeInTheDocument();
    await first.navigate('/admin/ustalar?q=xyz');
    expect(await screen.findByText("Bu so'rov bo'yicha usta topilmadi")).toBeInTheDocument();
  });

  it('shows the error with a retry button when the list does not load', async () => {
    let healthy = false;
    admin({
      [ALL]: () =>
        healthy ? json(200, { masters: [jasur] }) : json(500, { code: 'INTERNAL', message: 'x' }),
    });
    renderAt('/admin/ustalar');
    expect(await screen.findByRole('alert')).toHaveTextContent('Serverda xato yuz berdi');
    healthy = true;
    await user.click(screen.getByRole('button', { name: 'Qayta urinish' }));
    expect(await screen.findByRole('article', { name: 'Jasur Karimov' })).toBeInTheDocument();
  });
});
