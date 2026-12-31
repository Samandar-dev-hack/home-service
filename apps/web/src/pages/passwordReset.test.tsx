import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../AppProviders';
import Login from './Login';
import { ForgotPasswordPage, ResetPasswordPage } from './PasswordResetPages';

const fetchMock = vi.fn();

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderAt(path: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AppProviders>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/kirish" element={<Login />} />
            <Route path="/parolni-unutdim" element={<ForgotPasswordPage />} />
            <Route path="/parolni-tiklash/:token" element={<ResetPasswordPage />} />
            <Route path="/mijoz" element={<p>Mijoz sahifasi</p>} />
          </Routes>
        </MemoryRouter>
      </AppProviders>
    </QueryClientProvider>,
  );
}

const user = userEvent.setup();

describe('password reset', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('links from the login page to the forgot page', async () => {
    fetchMock.mockResolvedValue(json(200, { subscriptionEnabled: true, telegramBot: 'hs_bot' }));
    renderAt('/kirish');
    await user.click(screen.getByRole('link', { name: 'Parolni unutdingizmi?' }));
    expect(await screen.findByRole('link', { name: "Telegram'da ochish" })).toHaveAttribute(
      'href',
      'https://t.me/hs_bot?start=reset',
    );
  });

  it('points to support when the bot is off', async () => {
    fetchMock.mockResolvedValue(json(200, { subscriptionEnabled: true, telegramBot: null }));
    renderAt('/parolni-unutdim');
    expect(await screen.findByText(/qo'llab-quvvatlash xizmati tiklaydi/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: "Telegram'da ochish" })).not.toBeInTheDocument();
  });

  it('saves the new password with the token and opens the home page', async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, { user: { id: 1, role: 'CUSTOMER', fullName: 'Ali', phone: '+998901234567' } }),
    );
    renderAt('/parolni-tiklash/abc123');
    await user.type(screen.getByLabelText('Yangi parol'), 'yangiParol99');
    await user.click(screen.getByRole('button', { name: 'Parolni saqlash' }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/reset-password',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ token: 'abc123', password: 'yangiParol99' }),
      }),
    );
    expect(await screen.findByText('Mijoz sahifasi')).toBeInTheDocument();
  });

  it('offers a new link when the token is stale', async () => {
    fetchMock.mockResolvedValueOnce(json(400, { code: 'RESET_INVALID', message: 'x' }));
    renderAt('/parolni-tiklash/old');
    await user.type(screen.getByLabelText('Yangi parol'), 'yangiParol99');
    await user.click(screen.getByRole('button', { name: 'Parolni saqlash' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Havola eskirgan');
    expect(screen.getByRole('link', { name: 'Yangi havola olish' })).toHaveAttribute('href', '/parolni-unutdim');
  });
});
