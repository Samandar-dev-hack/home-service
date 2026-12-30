import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../AppProviders';
import type { Dictionary } from '../i18n';
import { ru } from '../i18n/ru';
import { uz } from '../i18n/uz';
import Register from './Register';

const fetchMock = vi.fn();

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderPage() {
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <AppProviders>
        <MemoryRouter initialEntries={['/royxatdan-otish']}>
          <Routes>
            <Route path="/royxatdan-otish" element={<Register />} />
            <Route path="/salom" element={<p>Salom sahifasi</p>} />
          </Routes>
        </MemoryRouter>
      </AppProviders>
    </QueryClientProvider>,
  );
  return { queryClient };
}

const user = userEvent.setup();

async function fillForm(t: Dictionary = uz) {
  await user.type(screen.getByLabelText(t.register.fullName), 'Ali Valiyev');
  await user.type(screen.getByLabelText(t.common.phone), '90 123 45 67');
  await user.type(screen.getByLabelText(t.common.password), 'sirli-parol-1');
}

function createdUser() {
  return json(201, {
    user: {
      id: 1,
      phone: '+998901234567',
      fullName: 'Ali Valiyev',
      role: 'CUSTOMER',
      masterStatus: null,
      mustChangePassword: false,
    },
  });
}

describe('Register', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('opens the account in one step and greets the customer on the welcome page', async () => {
    fetchMock.mockResolvedValueOnce(createdUser());
    const { queryClient } = renderPage();
    await fillForm();
    await user.click(screen.getByRole('button', { name: "Ro'yxatdan o'tish" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/register',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          phone: '90 123 45 67',
          password: 'sirli-parol-1',
          fullName: 'Ali Valiyev',
        }),
      }),
    );
    expect(await screen.findByText('Salom sahifasi')).toBeInTheDocument();
    expect(queryClient.getQueryData(['me'])).toMatchObject({
      role: 'CUSTOMER',
      fullName: 'Ali Valiyev',
      phone: '+998901234567',
    });
  });

  it('starts as a customer and lets a master pick their role', async () => {
    fetchMock.mockResolvedValueOnce(
      json(201, {
        user: {
          id: 2,
          phone: '+998901234567',
          fullName: 'Ali Valiyev',
          role: 'MASTER',
          masterStatus: 'PENDING',
          mustChangePassword: false,
        },
      }),
    );
    renderPage();
    expect(screen.getByRole('radio', { name: 'Mijozman' })).toBeChecked();
    expect(screen.queryByText(/Keyingi qadamda/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Ustaman' }));
    expect(screen.getByRole('radio', { name: 'Ustaman' })).toBeChecked();
    expect(screen.getByText(/Keyingi qadamda bo'limingiz/)).toBeInTheDocument();
    await fillForm();
    await user.click(screen.getByRole('button', { name: "Ro'yxatdan o'tish" }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/register',
      expect.objectContaining({
        body: JSON.stringify({
          phone: '90 123 45 67',
          password: 'sirli-parol-1',
          fullName: 'Ali Valiyev',
          role: 'MASTER',
        }),
      }),
    );
  });

  it('shows that the phone is taken and keeps what was typed', async () => {
    fetchMock.mockResolvedValueOnce(json(409, { code: 'PHONE_TAKEN', message: 'Boshqa server matni' }));
    renderPage();
    await fillForm();
    await user.click(screen.getByRole('button', { name: "Ro'yxatdan o'tish" }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Bu raqam ro'yxatdan o'tgan");
    expect(screen.queryByText('Boshqa server matni')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Ism va familiya')).toHaveValue('Ali Valiyev');
    expect(screen.getByLabelText('Telefon raqam')).toHaveValue('90 123 45 67');
    expect(screen.getByLabelText('Parol')).toHaveValue('sirli-parol-1');
    expect(screen.getByRole('button', { name: "Ro'yxatdan o'tish" })).toBeEnabled();
  });

  it('marks only the phone field when the phone is taken', async () => {
    fetchMock.mockResolvedValueOnce(json(409, { code: 'PHONE_TAKEN', message: 'x' }));
    renderPage();
    await fillForm();
    await user.click(screen.getByRole('button', { name: "Ro'yxatdan o'tish" }));
    await screen.findByRole('alert');
    const phone = screen.getByLabelText('Telefon raqam');
    expect(phone).toHaveAttribute('aria-invalid', 'true');
    expect(phone).toHaveAccessibleDescription("Bu raqam ro'yxatdan o'tgan");
    expect(screen.getByLabelText('Parol')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByLabelText('Ism va familiya')).not.toHaveAttribute('aria-invalid');
  });

  it('marks the password field when the password is too short, keeping its hint', async () => {
    fetchMock.mockResolvedValueOnce(json(400, { code: 'PASSWORD_SHORT', message: 'x' }));
    renderPage();
    await fillForm();
    await user.click(screen.getByRole('button', { name: "Ro'yxatdan o'tish" }));
    await screen.findByRole('alert');
    const password = screen.getByLabelText('Parol');
    expect(password).toHaveAttribute('aria-invalid', 'true');
    expect(password).toHaveAccessibleDescription(
      "Parol kamida 8 ta belgidan iborat bo'lsin Kamida 8 ta belgi",
    );
    expect(screen.getByLabelText('Telefon raqam')).not.toHaveAttribute('aria-invalid');
  });

  it('marks the name field when the name is missing', async () => {
    fetchMock.mockResolvedValueOnce(json(400, { code: 'NAME_INVALID', message: 'x' }));
    renderPage();
    await fillForm();
    await user.click(screen.getByRole('button', { name: "Ro'yxatdan o'tish" }));
    await screen.findByRole('alert');
    expect(screen.getByLabelText('Ism va familiya')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Telefon raqam')).not.toHaveAttribute('aria-invalid');
  });

  it('shows a server error in the chosen language', async () => {
    localStorage.setItem('hs.lang', 'ru');
    fetchMock.mockResolvedValueOnce(
      json(400, { code: 'PASSWORD_SHORT', message: "Parol kamida 8 ta belgidan iborat bo'lsin" }),
    );
    renderPage();
    await screen.findByLabelText(ru.register.fullName);
    await fillForm(ru);
    await user.click(screen.getByRole('button', { name: ru.register.submit }));
    expect(await screen.findByRole('alert')).toHaveTextContent(ru.errors.PASSWORD_SHORT);
  });

  it('keeps the button disabled while the request is running', async () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    renderPage();
    await fillForm();
    await user.click(screen.getByRole('button', { name: "Ro'yxatdan o'tish" }));
    expect(screen.getByRole('button', { name: "Ro'yxatdan o'tish" })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: "Ro'yxatdan o'tish" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('asks for the name, the phone and a new password, and nothing about email or a code', () => {
    renderPage();
    const phone = screen.getByLabelText('Telefon raqam');
    expect(phone).toHaveAttribute('type', 'tel');
    expect(phone).toHaveAttribute('autocomplete', 'tel');
    expect(phone).toHaveAttribute('placeholder', '+998 90 123 45 67');
    expect(phone).not.toHaveAccessibleDescription();
    expect(screen.getByLabelText('Ism va familiya')).toHaveAttribute('autocomplete', 'name');
    const password = screen.getByLabelText('Parol');
    expect(password).toHaveAttribute('type', 'password');
    expect(password).toHaveAttribute('autocomplete', 'new-password');
    expect(password).toHaveAccessibleDescription('Kamida 8 ta belgi');
    const names = screen.getAllByRole('textbox').map((field) => field.getAttribute('name'));
    expect(names).toEqual(['fullName', 'phone']);
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kod yuborish' })).not.toBeInTheDocument();
  });

  it('links back to the login page', () => {
    renderPage();
    expect(screen.getByRole('link', { name: 'Hisobim bor, kirish' })).toHaveAttribute('href', '/kirish');
  });
});
