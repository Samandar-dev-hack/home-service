import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { adminMaster, adminUser, bodyOf, calls, json, mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const CREATE = 'POST /admin/masters';
const PASSWORD = 'k7Rm2pQx9a';

const created = adminMaster({
  userId: 7,
  fullName: 'Sardor Usmonov',
  phone: '+998935556677',
  status: 'APPROVED',
  categories: ['elektr'],
  districtIds: [2, 12],
  about: '',
  documents: [],
  verifiedAt: '2026-12-21T06:00:00.000Z',
});

function admin(handlers: Record<string, unknown> = {}) {
  mockApi(fetchMock, handlers, adminUser);
}

async function fill() {
  await user.type(await screen.findByLabelText('Ism va familiya'), 'Sardor Usmonov');
  await user.type(screen.getByLabelText('Telefon raqam'), '93 555 66 77');
  await user.click(screen.getByRole('checkbox', { name: 'Elektrik' }));
  await user.click(await screen.findByRole('checkbox', { name: 'Chilonzor' }));
  await user.click(screen.getByRole('checkbox', { name: 'Yunusobod' }));
  await user.click(screen.getByRole('checkbox', { name: "Pasport ko'rildi" }));
  await user.click(screen.getByRole('checkbox', { name: 'Mahorati tekshirildi' }));
  await user.click(screen.getByRole('checkbox', { name: 'Shartnoma imzolandi' }));
}

const submit = () => user.click(screen.getByRole('button', { name: "Ustani ro'yxatga olish" }));

describe('new master form', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('asks for the name, the phone, the sections, the districts and the three checks', async () => {
    admin();
    renderAt('/admin/ustalar/yangi');
    expect(await screen.findByRole('heading', { name: 'Yangi usta', level: 1 })).toBeInTheDocument();
    const phone = screen.getByLabelText('Telefon raqam');
    expect(phone).toHaveAttribute('type', 'tel');
    expect(phone).toHaveAttribute('placeholder', '+998 90 123 45 67');
    const sections = screen.getByRole('group', { name: "Bo'limlar" });
    expect(
      within(sections)
        .getAllByRole('checkbox')
        .map((box) => box.parentElement?.textContent),
    ).toEqual(['Elektrik', 'Santexnik', 'Kafel va hammom', 'Eshik', 'Dezinfeksiya', 'Mebel', 'Malyarka']);
    const districts = screen.getByRole('group', { name: 'Ish tumanlari' });
    expect(await within(districts).findByRole('checkbox', { name: 'Chilonzor' })).not.toBeChecked();
    const checks = screen.getByRole('group', { name: 'Tekshiruv' });
    expect(
      within(checks)
        .getAllByRole('checkbox')
        .map((box) => box.getAttribute('aria-required')),
    ).toEqual(['true', 'true', 'true']);
    expect(screen.getByLabelText('Usta haqida (ixtiyoriy)')).toHaveValue('');
    expect(screen.getByRole('button', { name: "Ustani ro'yxatga olish" })).toBeEnabled();
    expect(screen.queryByLabelText('Parol')).not.toBeInTheDocument();
  });

  it('shows an error next to every empty field, sums them up and focuses the first one', async () => {
    admin();
    renderAt('/admin/ustalar/yangi');
    await screen.findByRole('checkbox', { name: 'Chilonzor' });
    await submit();
    const summary = screen.getByRole('alert');
    expect(
      within(summary)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Ism va familiyani kiriting',
      "Telefon raqam noto'g'ri. Namuna: +998 90 123 45 67",
      "Kamida bitta bo'limni tanlang",
      'Kamida bitta tumanni tanlang',
      'Avval uchta tekshiruvni belgilang',
    ]);
    const name = screen.getByLabelText('Ism va familiya');
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription('Ism va familiyani kiriting');
    expect(screen.getByLabelText('Telefon raqam')).toHaveAccessibleDescription(
      "Telefon raqam noto'g'ri. Namuna: +998 90 123 45 67",
    );
    expect(screen.getByRole('group', { name: "Bo'limlar" })).toHaveAccessibleDescription(
      "Kamida bitta bo'limni tanlang",
    );
    expect(screen.getByRole('group', { name: 'Ish tumanlari' })).toHaveAccessibleDescription(
      'Kamida bitta tumanni tanlang',
    );
    expect(screen.getByRole('group', { name: 'Tekshiruv' })).toHaveAccessibleDescription(
      /Avval uchta tekshiruvni belgilang/,
    );
    expect(calls(fetchMock, 'POST', '/admin/masters')).toHaveLength(0);
  });

  it('clears the error of a field once it is filled and focuses the next missing one', async () => {
    admin();
    renderAt('/admin/ustalar/yangi');
    await screen.findByRole('checkbox', { name: 'Chilonzor' });
    await submit();
    await user.type(screen.getByLabelText('Ism va familiya'), 'Sardor Usmonov');
    expect(screen.getByLabelText('Ism va familiya')).not.toHaveAttribute('aria-invalid');
    await user.type(screen.getByLabelText('Telefon raqam'), '93 555 66 77');
    await submit();
    expect(within(screen.getByRole('alert')).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole('checkbox', { name: 'Elektrik' })).toHaveFocus();
    expect(calls(fetchMock, 'POST', '/admin/masters')).toHaveLength(0);
  });

  it('refuses two checks out of three', async () => {
    admin();
    renderAt('/admin/ustalar/yangi');
    await fill();
    await user.click(screen.getByRole('checkbox', { name: 'Mahorati tekshirildi' }));
    await submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Avval uchta tekshiruvni belgilang');
    expect(screen.getByRole('checkbox', { name: 'Mahorati tekshirildi' })).toHaveFocus();
    expect(calls(fetchMock, 'POST', '/admin/masters')).toHaveLength(0);
  });

  it('chooses and clears every district with one control', async () => {
    admin();
    renderAt('/admin/ustalar/yangi');
    const districts = await screen.findByRole('group', { name: 'Ish tumanlari' });
    await within(districts).findByRole('checkbox', { name: 'Chilonzor' });
    const all = within(districts).getByRole('checkbox', { name: 'Hamma tumanlar' });
    await user.click(all);
    for (const name of ['Bektemir', 'Chilonzor', 'Mirobod', 'Yunusobod']) {
      expect(within(districts).getByRole('checkbox', { name })).toBeChecked();
    }
    expect(all).toBeChecked();
    await user.click(within(districts).getByRole('checkbox', { name: 'Mirobod' }));
    expect(all).not.toBeChecked();
    await user.click(all);
    await user.click(all);
    expect(within(districts).getByRole('checkbox', { name: 'Bektemir' })).not.toBeChecked();
  });

  it('registers the master and shows the password once, then opens the master page', async () => {
    const log = vi.spyOn(console, 'log');
    const info = vi.spyOn(console, 'info');
    admin({
      [CREATE]: () => json(201, { master: created, password: PASSWORD }),
      'GET /admin/masters/7': { master: created },
    });
    const router = renderAt('/admin/ustalar/yangi');
    await fill();
    await user.type(screen.getByLabelText('Usta haqida (ixtiyoriy)'), '  8 yil tajriba  ');
    await submit();

    const dialog = await screen.findByRole('dialog', { name: "Sardor Usmonov ro'yxatga olindi" });
    expect(bodyOf(calls(fetchMock, 'POST', '/admin/masters')[0])).toEqual({
      fullName: 'Sardor Usmonov',
      phone: '93 555 66 77',
      categories: ['elektr'],
      districtIds: [2, 12],
      about: '8 yil tajriba',
      checks: { passport: true, skill: true, contract: true },
    });
    expect(within(dialog).getByText(PASSWORD)).toHaveClass('font-mono');
    expect(dialog).toHaveTextContent(
      "Parolni ustaga ayting. U birinchi kirishda o'z parolini qo'yadi. Bu oyna yopilgach parol qayta ko'rsatilmaydi",
    );
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Nusxalash' }));
    expect(await within(dialog).findByText('Nusxalandi')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(PASSWORD);

    await user.click(within(dialog).getByRole('button', { name: 'Tayyor' }));
    expect(await screen.findByRole('heading', { name: 'Sardor Usmonov', level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/ustalar/7');
    expect(router.state.location.search).toBe('');
    expect(screen.queryByText(PASSWORD)).not.toBeInTheDocument();
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain(PASSWORD);
    expect(JSON.stringify([...log.mock.calls, ...info.mock.calls])).not.toContain(PASSWORD);
    expect(calls(fetchMock, 'POST', '/admin/masters')).toHaveLength(1);
  });

  it('leaves the about text out when it is empty', async () => {
    admin({ [CREATE]: () => json(201, { master: created, password: PASSWORD }) });
    renderAt('/admin/ustalar/yangi');
    await fill();
    await submit();
    await screen.findByRole('dialog');
    expect(bodyOf(calls(fetchMock, 'POST', '/admin/masters')[0])).not.toHaveProperty('about');
  });

  it('selects the password for copying by hand when the clipboard is not allowed', async () => {
    admin({ [CREATE]: () => json(201, { master: created, password: PASSWORD }) });
    renderAt('/admin/ustalar/yangi');
    await fill();
    await submit();
    const dialog = await screen.findByRole('dialog');
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    await user.click(within(dialog).getByRole('button', { name: 'Nusxalash' }));
    expect(await within(dialog).findByText(/Nusxalab bo'lmadi/)).toBeInTheDocument();
    expect(window.getSelection()?.toString()).toBe(PASSWORD);
  });

  it('ties a taken phone to the phone field and keeps the form', async () => {
    admin({ [CREATE]: () => json(409, { code: 'PHONE_TAKEN', message: 'x' }) });
    renderAt('/admin/ustalar/yangi');
    await fill();
    await submit();
    const phone = screen.getByLabelText('Telefon raqam');
    await waitFor(() => expect(phone).toHaveAttribute('aria-invalid', 'true'));
    expect(phone).toHaveAccessibleDescription("Bu raqam ro'yxatdan o'tgan");
    expect(phone).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent("Bu raqam ro'yxatdan o'tgan");
    expect(screen.getByLabelText('Ism va familiya')).toHaveValue('Sardor Usmonov');
    expect(screen.getByRole('checkbox', { name: 'Chilonzor' })).toBeChecked();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: "Ustani ro'yxatga olish" })).toBeEnabled();
  });

  it('shows another server error above the button', async () => {
    admin({ [CREATE]: () => json(500, { code: 'INTERNAL', message: 'x' }) });
    renderAt('/admin/ustalar/yangi');
    await fill();
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Serverda xato yuz berdi');
  });

  it('sends the form once while it is being saved', async () => {
    admin({ [CREATE]: () => new Promise<Response>(() => {}) });
    renderAt('/admin/ustalar/yangi');
    await fill();
    await submit();
    expect(screen.getByRole('button', { name: "Ustani ro'yxatga olish" })).toBeDisabled();
    expect(calls(fetchMock, 'POST', '/admin/masters')).toHaveLength(1);
  });
});
