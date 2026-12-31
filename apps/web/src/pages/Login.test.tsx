import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../AppProviders';
import Login from './Login';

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
        <MemoryRouter initialEntries={['/kirish']}>
          <Routes>
            <Route path="/kirish" element={<Login />} />
            <Route path="/salom" element={<p>Salom sahifasi</p>} />
          </Routes>
        </MemoryRouter>
      </AppProviders>
    </QueryClientProvider>,
  );
  return { queryClient };
}

const user = userEvent.setup();

async function fillAndSubmit() {
  await user.type(screen.getByLabelText('Telefon raqam'), '90 123 45 67');
  await user.type(screen.getByLabelText('Parol'), 'xato-parol');
  await user.click(screen.getByRole('button', { name: 'Kirish' }));
}

describe('Login', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('sends the typed phone and password and shows the dictionary text on failure', async () => {
    fetchMock.mockResolvedValueOnce(json(401, { code: 'BAD_CREDENTIALS', message: 'Boshqa server matni' }));
    renderPage();
    await fillAndSubmit();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ phone: '90 123 45 67', password: 'xato-parol' }),
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent("Telefon yoki parol noto'g'ri");
    expect(screen.queryByText('Boshqa server matni')).not.toBeInTheDocument();
  });

  it('ties the error to the phone and password fields', async () => {
    fetchMock.mockResolvedValueOnce(json(401, { code: 'BAD_CREDENTIALS', message: 'x' }));
    renderPage();
    const phone = screen.getByLabelText('Telefon raqam');
    const password = screen.getByLabelText('Parol');
    expect(phone).not.toHaveAttribute('aria-invalid');
    expect(password).not.toHaveAttribute('aria-invalid');
    await fillAndSubmit();
    const alert = await screen.findByRole('alert');
    expect(alert.id).not.toBe('');
    for (const field of [phone, password]) {
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(field).toHaveAccessibleDescription("Telefon yoki parol noto'g'ri");
    }
  });

  it('remembers the user and leaves the page after a successful login', async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, {
        user: {
          id: 1,
          phone: '+998901234567',
          fullName: 'Ali Valiyev',
          role: 'CUSTOMER',
          masterStatus: null,
        },
      }),
    );
    const { queryClient } = renderPage();
    await fillAndSubmit();
    expect(await screen.findByText('Salom sahifasi')).toBeInTheDocument();
    expect(queryClient.getQueryData(['me'])).toMatchObject({ phone: '+998901234567' });
  });

  it('asks for a phone number, not an email', () => {
    renderPage();
    const phone = screen.getByLabelText('Telefon raqam');
    expect(phone).toHaveAttribute('type', 'tel');
    expect(phone).toHaveAttribute('autocomplete', 'tel');
    expect(phone).toHaveAttribute('placeholder', '+998 90 123 45 67');
    expect(screen.getByLabelText('Parol')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Parol')).toHaveAttribute('autocomplete', 'current-password');
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    const names = screen.getAllByRole('textbox').map((field) => field.getAttribute('name'));
    expect(names).toEqual(['phone']);
  });

  it('keeps the button disabled while the request is running', async () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    renderPage();
    await fillAndSubmit();
    expect(screen.getByRole('button', { name: 'Kirish' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('says the password is being checked while the request is running', async () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    renderPage();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    await fillAndSubmit();
    expect(screen.getByRole('status')).toHaveTextContent('Parol tekshirilmoqda…');
  });

  it('shows and hides the password with the eye button', async () => {
    renderPage();
    const password = screen.getByLabelText('Parol');
    await user.type(password, 'sirli-parol');
    await user.click(screen.getByRole('button', { name: "Parolni ko'rsatish" }));
    expect(password).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Parolni yashirish' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Parolni yashirish' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('makes the mascot sad after a wrong password until the form changes', async () => {
    fetchMock.mockResolvedValueOnce(json(401, { code: 'BAD_CREDENTIALS', message: 'x' }));
    renderPage();
    await fillAndSubmit();
    await screen.findByRole('alert');
    expect(document.querySelector('[data-mood]')).toHaveAttribute('data-mood', 'sad');
    await user.type(screen.getByLabelText('Parol'), '1');
    expect(document.querySelector('[data-mood]')).not.toHaveAttribute('data-mood', 'sad');
  });

  it('says the internet is down when the request cannot be sent', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    renderPage();
    await fillAndSubmit();
    expect(await screen.findByRole('alert')).toHaveTextContent("Internet yo'q. Ulanib, qayta urinib ko'ring");
  });

  it('links to the registration and password reset pages only', () => {
    renderPage();
    expect(screen.getByRole('link', { name: "Ro'yxatdan o'tish" })).toHaveAttribute(
      'href',
      '/royxatdan-otish',
    );
    expect(screen.getByRole('link', { name: 'Parolni unutdingizmi?' })).toHaveAttribute(
      'href',
      '/parolni-unutdim',
    );
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });
});
