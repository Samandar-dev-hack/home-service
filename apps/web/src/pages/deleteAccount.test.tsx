import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import type { SessionUser } from '../auth/types';
import {
  bodyOf,
  calls,
  customer,
  json,
  masterProfile,
  masterUser,
  mockApi,
  renderAt,
  stubFetch,
} from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const DELETE = 'POST /auth/delete-account';

function deletable(who: SessionUser, answer: (password: string) => Response) {
  let signedIn = true;
  mockApi(fetchMock, {
    'GET /auth/me': () =>
      signedIn
        ? json(200, { user: who })
        : json(401, { code: 'UNAUTHENTICATED', message: 'Avval tizimga kiring' }),
    'GET /addresses': { addresses: [] },
    'GET /master/profile': { profile: masterProfile() },
    [DELETE]: (init: RequestInit | undefined) => {
      const response = answer((bodyOf(init!) as { password: string }).password);
      if (response.status === 204) {
        signedIn = false;
      }
      return response;
    },
  });
}

async function openDialog() {
  await user.click(await screen.findByRole('button', { name: "Hisobni o'chirish" }));
  return screen.getByRole('dialog', { name: "Hisobni o'chirasizmi?" });
}

describe('delete account', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('explains what is deleted and kept and asks for the password', async () => {
    deletable(customer, () => new Response(null, { status: 204 }));
    renderAt('/mijoz/profil');
    const dialog = await openDialog();
    expect(dialog).toHaveTextContent('Saqlangan manzillar');
    expect(dialog).toHaveTextContent("O'tgan buyurtmalar");
    const password = within(dialog).getByLabelText('Parol');
    expect(password).toHaveFocus();
    expect(password).toHaveAttribute('autocomplete', 'current-password');
    await user.click(within(dialog).getByRole('button', { name: "O'chirish" }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Parolni kiriting');
    expect(calls(fetchMock, 'POST', '/auth/delete-account')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Qoldirish' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the server answer when the password is wrong or orders are open', async () => {
    deletable(customer, (password) =>
      password === 'xato-parol'
        ? json(401, { code: 'BAD_CREDENTIALS', message: "Telefon yoki parol noto'g'ri" })
        : json(409, {
            code: 'ACCOUNT_HAS_ACTIVE_ORDERS',
            message: 'Avval faol buyurtmalarni yakunlang yoki bekor qiling',
          }),
    );
    renderAt('/mijoz/profil');
    const dialog = await openDialog();
    await user.type(within(dialog).getByLabelText('Parol'), 'xato-parol');
    await user.click(within(dialog).getByRole('button', { name: "O'chirish" }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent("Telefon yoki parol noto'g'ri");
    await user.clear(within(dialog).getByLabelText('Parol'));
    await user.type(within(dialog).getByLabelText('Parol'), 'parol12345');
    await user.click(within(dialog).getByRole('button', { name: "O'chirish" }));
    expect(
      await within(dialog).findByText('Avval faol buyurtmalarni yakunlang yoki bekor qiling'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Profil', level: 1 })).toBeInTheDocument();
  });

  it('deletes the customer account, signs out and goes home with a confirmation', async () => {
    deletable(customer, () => new Response(null, { status: 204 }));
    const router = renderAt('/mijoz/profil');
    const dialog = await openDialog();
    await user.type(within(dialog).getByLabelText('Parol'), 'parol12345');
    await user.click(within(dialog).getByRole('button', { name: "O'chirish" }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect((await screen.findByText("Hisobingiz o'chirildi")).closest('[role="status"]')).not.toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Elektrik va santexnik uyingizga keladi', level: 1 }),
    ).toBeInTheDocument();
    expect(bodyOf(calls(fetchMock, 'POST', '/auth/delete-account')[0])).toEqual({ password: 'parol12345' });
  });

  it('lets a master delete the account from the master settings', async () => {
    deletable(masterUser, () => new Response(null, { status: 204 }));
    const router = renderAt('/usta/profil/sozlamalar');
    const dialog = await openDialog();
    await user.type(within(dialog).getByLabelText('Parol'), 'parol12345');
    await user.click(within(dialog).getByRole('button', { name: "O'chirish" }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByText("Hisobingiz o'chirildi")).toBeInTheDocument();
  });
});
