import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import type { AdminMaster } from '../admin/hooks';
import { adminMaster, adminUser, bodyOf, calls, json, mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const active = adminMaster({
  status: 'APPROVED',
  verifiedAt: '2026-12-18T06:00:00.000Z',
  activeOrders: 2,
  rating: { average: 4.8, count: 12 },
});

function serve(start: AdminMaster, handlers: Record<string, unknown> = {}) {
  const state = { master: start, overview: 0, lists: 0 };
  const change = (patch: Partial<AdminMaster>) => () => {
    state.master = { ...state.master, ...patch };
    return json(200, { master: state.master });
  };
  mockApi(
    fetchMock,
    {
      'GET /admin/masters/2': () => json(200, { master: state.master }),
      'GET /admin/masters': () => {
        state.lists += 1;
        return json(200, { masters: [state.master] });
      },
      'GET /admin/overview': () => {
        state.overview += 1;
        return json(200, { customers: 1, masters: 1, pendingMasters: 0 });
      },
      'POST /admin/masters/2/suspend': change({
        status: 'SUSPENDED',
        suspendedAt: '2026-12-21T07:00:00.000Z',
        suspendReason: 'Mijozga qo’pollik qildi',
      }),
      'POST /admin/masters/2/resume': change({ status: 'APPROVED', suspendedAt: null, suspendReason: null }),
      'POST /admin/masters/2/approve': change({ status: 'APPROVED', verifiedAt: '2026-12-21T07:00:00.000Z' }),
      'POST /admin/masters/2/reject': change({ status: 'REJECTED' }),
      'PATCH /admin/masters/2': change({ fullName: 'Jasur Karimov Aka', categories: ['santexnika'] }),
      ...handlers,
    },
    adminUser,
  );
  return state;
}

const actions = () => screen.getByRole('region', { name: 'Amallar' });

function buttons(): string[] {
  return within(actions())
    .getAllByRole('button')
    .map((button) => button.textContent ?? '');
}

describe('master page of the admin', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows everything the admin knows about an active master', async () => {
    serve(active);
    renderAt('/admin/ustalar/2');
    expect(await screen.findByRole('heading', { name: 'Jasur Karimov', level: 1 })).toBeInTheDocument();
    expect(document.title).toBe('Jasur Karimov · Home Service');
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Ustalar' })).toHaveAttribute(
      'href',
      '/admin/ustalar',
    );
    const summary = screen.getByRole('region', { name: "Ma'lumot" });
    expect(within(summary).getByRole('link', { name: '+998 90 111 22 33' })).toHaveAttribute(
      'href',
      'tel:+998901112233',
    );
    expect(within(summary).getByText('Faol')).toBeInTheDocument();
    expect(within(summary).getByText('Elektrik, Santexnik')).toBeInTheDocument();
    expect(await within(summary).findByText('Chilonzor, Yunusobod')).toBeInTheDocument();
    expect(within(summary).getByText('10 yillik tajriba')).toBeInTheDocument();
    expect(within(summary).getByText('12 ta baho')).toBeInTheDocument();
    expect(within(summary).getByText('Faol buyurtmalar').nextElementSibling).toHaveTextContent('2');
    expect(within(summary).getByText("Ro'yxatga olingan").nextElementSibling).toHaveTextContent(
      '15-dek, 2026',
    );
    expect(within(summary).getByText('Tekshirilgan').nextElementSibling).toHaveTextContent('18-dek, 2026');
    expect(buttons()).toEqual(['Tahrirlash', 'Yangi parol', "To'xtatish"]);
  });

  it('keeps the old document pictures of a legacy application reachable', async () => {
    serve(active);
    renderAt('/admin/ustalar/2');
    const documents = await screen.findByRole('list', { name: 'Eski hujjat rasmlari' });
    const first = within(documents).getByRole('link', { name: /1-hujjat/ });
    expect(first).toHaveAttribute('href', '/api/admin/masters/2/documents/5');
    expect(first).toHaveAttribute('target', '_blank');
    expect(within(documents).getByRole('img', { name: '2-hujjat' })).toHaveAttribute(
      'src',
      '/api/admin/masters/2/documents/6',
    );
  });

  it('shows no document list for a master the admin registered', async () => {
    serve({ ...active, documents: [] });
    renderAt('/admin/ustalar/2');
    await screen.findByRole('heading', { name: 'Jasur Karimov', level: 1 });
    expect(screen.queryByRole('list', { name: 'Eski hujjat rasmlari' })).not.toBeInTheDocument();
  });

  it('shows where the master lives, or that the application is not filled in', async () => {
    serve({
      ...active,
      homeRegion: 'toshkent-viloyati',
      homeDistrict: 'chirchiq-shahri',
      homeAddress: "Navoiy ko'chasi 7",
    });
    renderAt('/admin/ustalar/2');
    expect(await screen.findByText("Toshkent viloyati, Chirchiq shahri, Navoiy ko'chasi 7")).toBeInTheDocument();
  });

  it('says when a master has not filled in the application', async () => {
    serve({ ...active, appliedAt: null });
    renderAt('/admin/ustalar/2');
    expect(await screen.findByText("Ariza hali to'ldirilmagan")).toBeInTheDocument();
  });

  it('says when the master is not found', async () => {
    mockApi(
      fetchMock,
      { 'GET /admin/masters/99': () => json(404, { code: 'NOT_FOUND', message: 'x' }) },
      adminUser,
    );
    renderAt('/admin/ustalar/99');
    expect(await screen.findByRole('heading', { name: 'Usta topilmadi', level: 1 })).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Ustalar' })).toHaveAttribute(
      'href',
      '/admin/ustalar',
    );
  });

  it('stops a master with a reason and then shows the reason and the date on top', async () => {
    const state = serve(active);
    renderAt('/admin/ustalar/2');
    await screen.findByRole('heading', { name: 'Jasur Karimov', level: 1 });
    await user.click(within(actions()).getByRole('button', { name: "To'xtatish" }));
    const dialog = screen.getByRole('dialog', { name: "Ustani to'xtatasizmi?" });
    expect(dialog).toHaveTextContent(
      'Usta kira olmaydi va yangi buyurtma olmaydi. Faol buyurtmalari qayta navbatga tushadi.',
    );
    await user.type(within(dialog).getByLabelText("To'xtatish sababi"), 'ab');
    await user.click(within(dialog).getByRole('button', { name: "Ha, to'xtatish" }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Sababni yozing (3–300 belgi)');
    expect(calls(fetchMock, 'POST', '/admin/masters/2/suspend')).toHaveLength(0);
    await user.type(within(dialog).getByLabelText("To'xtatish sababi"), 'c  ');
    await user.click(within(dialog).getByRole('button', { name: "Ha, to'xtatish" }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bodyOf(calls(fetchMock, 'POST', '/admin/masters/2/suspend')[0])).toEqual({ reason: 'abc' });
    expect(await screen.findByText("Jasur Karimov to'xtatildi")).toBeInTheDocument();
    const banner = screen.getByRole('region', { name: "To'xtatilgan" });
    expect(banner).toHaveTextContent("To'xtatilgan: 21-dek, 2026, 12:00");
    expect(banner).toHaveTextContent('Mijozga qo’pollik qildi');
    expect(buttons()).toEqual(['Tahrirlash', 'Yangi parol', 'Qayta yoqish']);
    expect(state.master.status).toBe('SUSPENDED');
  });

  it('turns a stopped master back on after asking', async () => {
    serve({
      ...active,
      status: 'SUSPENDED',
      suspendedAt: '2026-12-20T07:00:00.000Z',
      suspendReason: 'Uch marta kelmadi',
    });
    renderAt('/admin/ustalar/2');
    const banner = await screen.findByRole('region', { name: "To'xtatilgan" });
    expect(banner).toHaveTextContent('Uch marta kelmadi');
    await user.click(within(actions()).getByRole('button', { name: 'Qayta yoqish' }));
    const dialog = screen.getByRole('dialog', { name: 'Usta qayta yoqilsinmi?' });
    expect(calls(fetchMock, 'POST', '/admin/masters/2/resume')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Ha, yoqish' }));
    expect(await screen.findByText('Jasur Karimov qayta yoqildi')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: "To'xtatilgan" })).not.toBeInTheDocument();
    expect(buttons()).toEqual(['Tahrirlash', 'Yangi parol', "To'xtatish"]);
    expect(calls(fetchMock, 'POST', '/admin/masters/2/resume')).toHaveLength(1);
  });

  it('approves a waiting application only with the three checks', async () => {
    serve(adminMaster({ status: 'PENDING' }));
    renderAt('/admin/ustalar/2');
    await screen.findByRole('heading', { name: 'Jasur Karimov', level: 1 });
    expect(screen.getByRole('region', { name: "Ma'lumot" })).toHaveTextContent('Tekshirilmagan');
    expect(buttons()).toEqual(['Tasdiqlash', 'Rad etish', 'Tahrirlash', 'Yangi parol']);
    await user.click(within(actions()).getByRole('button', { name: 'Tasdiqlash' }));
    const dialog = screen.getByRole('dialog', { name: 'Ustani tasdiqlash' });
    await user.click(within(dialog).getByRole('checkbox', { name: "Pasport ko'rildi" }));
    await user.click(within(dialog).getByRole('button', { name: 'Tasdiqlash' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Avval uchta tekshiruvni belgilang');
    expect(calls(fetchMock, 'POST', '/admin/masters/2/approve')).toHaveLength(0);
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mahorati tekshirildi' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Shartnoma imzolandi' }));
    await user.click(within(dialog).getByRole('button', { name: 'Tasdiqlash' }));
    expect(await screen.findByText('Jasur Karimov tasdiqlandi')).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/admin/masters/2/approve')[0])).toEqual({
      checks: { passport: true, skill: true, contract: true },
    });
    expect(buttons()).toEqual(['Tahrirlash', 'Yangi parol', "To'xtatish"]);
  });

  it('rejects a waiting application after asking', async () => {
    serve(adminMaster({ status: 'PENDING' }));
    renderAt('/admin/ustalar/2');
    await screen.findByRole('heading', { name: 'Jasur Karimov', level: 1 });
    await user.click(within(actions()).getByRole('button', { name: 'Rad etish' }));
    const dialog = screen.getByRole('dialog', { name: 'Ariza rad etilsinmi?' });
    await user.click(within(dialog).getByRole('button', { name: 'Ha, rad etish' }));
    expect(await screen.findByText('Jasur Karimov rad etildi')).toBeInTheDocument();
    expect(calls(fetchMock, 'POST', '/admin/masters/2/reject')).toHaveLength(1);
    expect(buttons()).toEqual(['Tasdiqlash', 'Tahrirlash', 'Yangi parol']);
  });

  it('lets an approved master who was never verified be verified or stopped', async () => {
    serve(adminMaster({ status: 'APPROVED', verifiedAt: null }));
    renderAt('/admin/ustalar/2');
    await screen.findByRole('heading', { name: 'Jasur Karimov', level: 1 });
    expect(buttons()).toEqual(['Tasdiqlash', 'Tahrirlash', 'Yangi parol', "To'xtatish"]);
  });

  it('shows the server answer in the dialog when an action is refused', async () => {
    serve(active, {
      'POST /admin/masters/2/suspend': () => json(409, { code: 'MASTER_NOT_ACTIVE', message: 'x' }),
    });
    renderAt('/admin/ustalar/2');
    await screen.findByRole('heading', { name: 'Jasur Karimov', level: 1 });
    await user.click(within(actions()).getByRole('button', { name: "To'xtatish" }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText("To'xtatish sababi"), 'Sabab bor');
    await user.click(within(dialog).getByRole('button', { name: "Ha, to'xtatish" }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent("Faqat faol ustani to'xtatish mumkin");
  });

  it('changes the name and the sections', async () => {
    serve(active);
    renderAt('/admin/ustalar/2');
    await screen.findByRole('heading', { name: 'Jasur Karimov', level: 1 });
    await user.click(within(actions()).getByRole('button', { name: 'Tahrirlash' }));
    const dialog = screen.getByRole('dialog', { name: "Ism va bo'limni o'zgartirish" });
    const name = within(dialog).getByLabelText('Ism va familiya');
    expect(name).toHaveValue('Jasur Karimov');
    expect(within(dialog).getByRole('checkbox', { name: 'Elektrik' })).toBeChecked();
    await user.click(within(dialog).getByRole('checkbox', { name: 'Elektrik' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Santexnik' }));
    await user.click(within(dialog).getByRole('button', { name: 'Saqlash' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent("Kamida bitta bo'limni tanlang");
    expect(calls(fetchMock, 'PATCH', '/admin/masters/2')).toHaveLength(0);
    await user.click(within(dialog).getByRole('checkbox', { name: 'Santexnik' }));
    await user.type(name, ' Aka ');
    await user.click(within(dialog).getByRole('button', { name: 'Saqlash' }));
    expect(await screen.findByRole('heading', { name: 'Jasur Karimov Aka', level: 1 })).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'PATCH', '/admin/masters/2')[0])).toEqual({
      fullName: 'Jasur Karimov Aka',
      categories: ['santexnika'],
    });
    expect(screen.getByText("O'zgarishlar saqlandi")).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('gives a new password after asking and shows it once', async () => {
    serve(active, { 'POST /admin/users/2/password': () => json(200, { password: 'Zx81kQp2Lm' }) });
    const router = renderAt('/admin/ustalar/2');
    await screen.findByRole('heading', { name: 'Jasur Karimov', level: 1 });
    const opener = within(actions()).getByRole('button', { name: 'Yangi parol' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Yangi parol berilsinmi?' });
    expect(calls(fetchMock, 'POST', '/admin/users/2/password')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Ha, yangi parol' }));
    expect(await within(dialog).findByText('Zx81kQp2Lm')).toHaveClass('font-mono');
    expect(dialog).toHaveTextContent(/Bu oyna yopilgach parol qayta ko'rsatilmaydi/);
    await user.click(within(dialog).getByRole('button', { name: 'Nusxalash' }));
    expect(await navigator.clipboard.readText()).toBe('Zx81kQp2Lm');
    await user.click(within(dialog).getByRole('button', { name: 'Tayyor' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Zx81kQp2Lm')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(router.state.location.pathname + router.state.location.search).toBe('/admin/ustalar/2');
    expect(calls(fetchMock, 'POST', '/admin/users/2/password')).toHaveLength(1);
  });
});
