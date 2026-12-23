import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import { adminUser, adminUserRow, calls, json, mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const users = [
  adminUserRow(),
  adminUserRow({ id: 2, fullName: 'Jasur Karimov', phone: '+998901112233', role: 'MASTER' }),
];

describe('admin users', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('lists the users with phone and role', async () => {
    mockApi(fetchMock, { 'GET /admin/users?q=': { users } }, adminUser);
    renderAt('/admin/foydalanuvchilar');
    expect(await screen.findByRole('heading', { name: 'Foydalanuvchilar', level: 1 })).toBeInTheDocument();
    const ali = await screen.findByRole('article', { name: 'Ali Valiyev' });
    expect(within(ali).getByRole('link', { name: '+998 90 123 45 67' })).toHaveAttribute(
      'href',
      'tel:+998901234567',
    );
    expect(ali).toHaveTextContent('Mijoz');
    expect(screen.getByRole('article', { name: 'Jasur Karimov' })).toHaveTextContent('Usta');
  });

  it('searches by phone or name while typing, without a search button', async () => {
    mockApi(
      fetchMock,
      {
        'GET /admin/users?q=': { users },
        'GET /admin/users?q=90+111': { users: [users[1]] },
      },
      adminUser,
    );
    renderAt('/admin/foydalanuvchilar');
    await screen.findByRole('article', { name: 'Ali Valiyev' });
    expect(screen.queryByRole('button', { name: 'Qidirish' })).toBeNull();
    await user.type(screen.getByLabelText('Telefon yoki ism'), ' 90 111 ');
    expect(await screen.findByRole('article', { name: 'Jasur Karimov' })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('article', { name: 'Ali Valiyev' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('status')).toHaveTextContent('1 ta topildi');
    const searches = fetchMock.mock.calls.filter(([url]) => String(url).startsWith('/api/admin/users?q=9'));
    expect(searches).toHaveLength(1);
  });

  it('searches at once on Enter and clears the search', async () => {
    mockApi(
      fetchMock,
      {
        'GET /admin/users?q=': { users },
        'GET /admin/users?q=ali': { users: [users[0]] },
      },
      adminUser,
    );
    renderAt('/admin/foydalanuvchilar');
    await screen.findByRole('article', { name: 'Jasur Karimov' });
    const input = screen.getByLabelText('Telefon yoki ism');
    await user.type(input, 'ali{Enter}');
    await waitFor(() => expect(calls(fetchMock, 'GET', '/admin/users?q=ali')).toHaveLength(1), {
      timeout: 200,
    });
    await waitFor(() =>
      expect(screen.queryByRole('article', { name: 'Jasur Karimov' })).not.toBeInTheDocument(),
    );
    await user.click(screen.getByRole('button', { name: 'Qidiruvni tozalash' }));
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(await screen.findByRole('article', { name: 'Jasur Karimov' })).toBeInTheDocument();
  });

  it('filters by role with the counts of each role', async () => {
    const counts = { all: 48, CUSTOMER: 41, MASTER: 7 };
    mockApi(
      fetchMock,
      {
        'GET /admin/users?q=': { users, counts },
        'GET /admin/users?q=&role=MASTER': { users: [users[1]], counts },
      },
      adminUser,
    );
    renderAt('/admin/foydalanuvchilar');
    await screen.findByRole('article', { name: 'Ali Valiyev' });
    const group = screen.getByRole('group', { name: 'Rol' });
    expect(
      within(group)
        .getAllByRole('button')
        .map((tab) => tab.textContent),
    ).toEqual(['Hammasi48', 'Mijozlar41', 'Ustalar7']);
    await user.click(within(group).getByRole('button', { name: /^Ustalar/ }));
    await waitFor(() =>
      expect(screen.queryByRole('article', { name: 'Ali Valiyev' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('article', { name: 'Jasur Karimov' })).toBeInTheDocument();
    expect(within(group).getByRole('button', { name: /^Ustalar/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('says when nobody was found', async () => {
    mockApi(fetchMock, { 'GET /admin/users?q=': { users: [] } }, adminUser);
    renderAt('/admin/foydalanuvchilar');
    expect(await screen.findByText('Hech kim topilmadi')).toBeInTheDocument();
  });

  it('gives a new password after asking and shows it once with a copy button', async () => {
    mockApi(
      fetchMock,
      {
        'GET /admin/users?q=': { users },
        'POST /admin/users/1/password': () => json(200, { password: 'k7Rm2pQx9a' }),
      },
      adminUser,
    );
    renderAt('/admin/foydalanuvchilar');
    const ali = await screen.findByRole('article', { name: 'Ali Valiyev' });
    const opener = within(ali).getByRole('button', { name: 'Yangi parol' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Yangi parol berilsinmi?' });
    expect(dialog).toHaveTextContent('Ali Valiyev');
    expect(calls(fetchMock, 'POST', '/admin/users/1/password')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Ha, yangi parol' }));
    expect(await within(dialog).findByText('k7Rm2pQx9a')).toBeInTheDocument();
    expect(dialog).toHaveTextContent(/telefonda/);
    await user.click(within(dialog).getByRole('button', { name: 'Nusxalash' }));
    expect(await within(dialog).findByText('Nusxalandi')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe('k7Rm2pQx9a');
    await user.click(within(dialog).getByRole('button', { name: 'Yopish' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('k7Rm2pQx9a')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(calls(fetchMock, 'POST', '/admin/users/1/password')).toHaveLength(1);
  });

  it('closes the question without giving a password', async () => {
    mockApi(fetchMock, { 'GET /admin/users?q=': { users } }, adminUser);
    renderAt('/admin/foydalanuvchilar');
    const ali = await screen.findByRole('article', { name: 'Ali Valiyev' });
    await user.click(within(ali).getByRole('button', { name: 'Yangi parol' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls(fetchMock, 'POST', '/admin/users/1/password')).toHaveLength(0);
  });
});
