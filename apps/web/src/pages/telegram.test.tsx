import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { TelegramStatus } from '../telegram/hooks';
import { calls, json, masterProfile, masterUser, mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;
let openMock: Mock;

const user = userEvent.setup();

const BOT_URL = 'https://t.me/hs_test_bot?start=abcdefghijklmnopqrstuvwx';

function telegramApi(initial: TelegramStatus) {
  let status = initial;
  return {
    'GET /addresses': { addresses: [] },
    'GET /master/profile': { profile: masterProfile() },
    'GET /telegram': () => json(200, status),
    'POST /telegram/link': { url: BOT_URL },
    'DELETE /telegram/link': () => {
      status = { ...status, linked: false };
      return new Response(null, { status: 204 });
    },
  };
}

async function section() {
  const heading = await screen.findByRole('heading', { name: 'Telegram xabarlari', level: 2 });
  return heading.closest('section') as HTMLElement;
}

describe('telegram section', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    openMock = vi.fn(() => null);
    vi.stubGlobal('open', openMock);
  });

  it('is hidden when the feature is off', async () => {
    mockApi(fetchMock, telegramApi({ enabled: false, botUsername: null, linked: false }));
    renderAt('/mijoz/profil');
    await screen.findByRole('heading', { name: 'Profil', level: 1 });
    await waitFor(() => expect(calls(fetchMock, 'GET', '/telegram')).toHaveLength(1));
    expect(screen.queryByRole('heading', { name: 'Telegram xabarlari' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Telegramni ulash' })).not.toBeInTheDocument();
  });

  it('is hidden when the status cannot be loaded', async () => {
    mockApi(fetchMock, { 'GET /addresses': { addresses: [] } });
    renderAt('/mijoz/profil');
    await screen.findByRole('heading', { name: 'Profil', level: 1 });
    await waitFor(() => expect(calls(fetchMock, 'GET', '/telegram')).toHaveLength(1));
    expect(screen.queryByRole('heading', { name: 'Telegram xabarlari' })).not.toBeInTheDocument();
  });

  it('asks for a start link, opens it and explains the next step', async () => {
    mockApi(fetchMock, telegramApi({ enabled: true, botUsername: 'hs_test_bot', linked: false }));
    renderAt('/mijoz/profil');
    const box = await section();
    expect(box).toHaveTextContent('Buyurtmalar va chat xabarlari haqida Telegramda xabar olasiz.');
    await user.click(within(box).getByRole('button', { name: 'Telegramni ulash' }));
    await waitFor(() => expect(openMock).toHaveBeenCalledWith(BOT_URL, '_blank', 'noopener,noreferrer'));
    expect(calls(fetchMock, 'POST', '/telegram/link')).toHaveLength(1);
    expect(within(box).getByRole('status')).toHaveTextContent(
      "Telegramda «Start» ni bosing, so'ng shu sahifani yangilang",
    );
    expect(within(box).getByRole('link', { name: 'Telegramni ochish' })).toHaveAttribute('href', BOT_URL);
  });

  it('shows the server error when the link cannot be made', async () => {
    mockApi(fetchMock, {
      ...telegramApi({ enabled: true, botUsername: 'hs_test_bot', linked: false }),
      'POST /telegram/link': () => json(500, { code: 'INTERNAL', message: 'Serverda xato yuz berdi' }),
    });
    renderAt('/mijoz/profil');
    const box = await section();
    await user.click(within(box).getByRole('button', { name: 'Telegramni ulash' }));
    expect(await within(box).findByRole('alert')).toHaveTextContent('Serverda xato yuz berdi');
    expect(openMock).not.toHaveBeenCalled();
  });

  it('shows the linked state on the master settings and unlinks', async () => {
    mockApi(fetchMock, telegramApi({ enabled: true, botUsername: 'hs_test_bot', linked: true }), masterUser);
    renderAt('/usta/profil/sozlamalar');
    const box = await section();
    expect(box).toHaveTextContent('Telegram ulangan');
    expect(within(box).queryByRole('button', { name: 'Telegramni ulash' })).not.toBeInTheDocument();
    await user.click(within(box).getByRole('button', { name: 'Uzish' }));
    expect(await within(box).findByRole('button', { name: 'Telegramni ulash' })).toBeInTheDocument();
    expect(calls(fetchMock, 'DELETE', '/telegram/link')).toHaveLength(1);
    expect(box).not.toHaveTextContent('Telegram ulangan');
  });
});
