import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '../auth/types';
import { appRoutes } from '../routes';
import { dictionaries } from '../testing';
import { languages } from './languages';

const fetchMock = vi.fn();

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockAnonymous() {
  fetchMock.mockImplementation(async (url: string) =>
    url === '/api/auth/login'
      ? json(401, { code: 'BAD_CREDENTIALS', message: "Telefon yoki parol noto'g'ri" })
      : json(401, { code: 'UNAUTHENTICATED', message: 'Avval tizimga kiring' }),
  );
}

function renderAt(path: string) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const user = userEvent.setup();

const customer: SessionUser = {
  id: 1,
  phone: '+998901234567',
  fullName: 'Ali Valiyev',
  role: 'CUSTOMER',
  masterStatus: null,
  mustChangePassword: false,
};

async function openSwitcher(name = "Til: O'zbekcha") {
  const trigger = await screen.findByRole('button', { name });
  await user.click(trigger);
  return trigger;
}

describe('language switcher', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('starts in Uzbek and marks the page language', async () => {
    mockAnonymous();
    renderAt('/kirish');
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: "Til: O'zbekcha" })).toHaveAttribute('aria-expanded', 'false');
    expect(document.documentElement.lang).toBe('uz');
  });

  it('lists the six languages with the current one marked', async () => {
    mockAnonymous();
    renderAt('/kirish');
    const trigger = await openSwitcher();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const options = within(screen.getByRole('list')).getAllByRole('button');
    expect(options.map((option) => option.textContent)).toEqual([
      "O'zbekcha",
      'Қазақша',
      'Кыргызча',
      'Тоҷикӣ',
      'Русский',
      'English',
    ]);
    expect(options[0]).toHaveAttribute('aria-current', 'true');
    expect(options.slice(1).every((option) => !option.hasAttribute('aria-current'))).toBe(true);
    for (const option of options) {
      expect(option.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('switches the whole page to Russian, saves it and keeps it after reopening', async () => {
    mockAnonymous();
    const first = renderAt('/kirish');
    const trigger = await openSwitcher();
    await user.click(screen.getByRole('button', { name: 'Русский' }));
    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeInTheDocument();
    expect(document.title).toBe('Вход · Home Service');
    expect(screen.getByRole('button', { name: 'Войти' })).toBeInTheDocument();
    expect(screen.getByLabelText('Номер телефона')).toHaveAttribute('type', 'tel');
    expect(screen.queryByText('Kirish')).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(trigger).toHaveAccessibleName('Язык: Русский');
    expect(trigger).toHaveFocus();
    expect(document.documentElement.lang).toBe('ru');
    expect(localStorage.getItem('hs.lang')).toBe('ru');

    first.unmount();
    renderAt('/kirish');
    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Язык: Русский' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('ru');
  });

  it.each(languages)('switches to $code', async ({ code, name }) => {
    mockAnonymous();
    renderAt('/kirish');
    await openSwitcher();
    await user.click(within(screen.getByRole('list')).getByRole('button', { name }));
    const dictionary = dictionaries[code];
    expect(await screen.findByRole('heading', { name: dictionary.login.title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `${dictionary.language.label}: ${name}` })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe(code);
  });

  it('ignores an unknown saved language', async () => {
    localStorage.setItem('hs.lang', 'xx');
    mockAnonymous();
    renderAt('/kirish');
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('uz');
  });

  it('closes on Escape and returns focus to the button', async () => {
    mockAnonymous();
    renderAt('/kirish');
    const trigger = await openSwitcher();
    await user.tab();
    expect(within(screen.getByRole('list')).getAllByRole('button')[0]).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });

  it('closes when Tab moves focus past the last row', async () => {
    mockAnonymous();
    renderAt('/kirish');
    await openSwitcher();
    const options = within(screen.getByRole('list')).getAllByRole('button');
    for (let step = 0; step < options.length; step += 1) {
      await user.tab();
    }
    expect(options[options.length - 1]).toHaveFocus();
    await user.tab();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: "Tungi ko'rinish" })).toHaveFocus();
  });

  it('closes on Escape without moving focus when focus is outside the switcher', async () => {
    mockAnonymous();
    renderAt('/kirish');
    const trigger = await openSwitcher();
    act(() => trigger.blur());
    expect(screen.getByRole('list')).toBeInTheDocument();
    expect(document.body).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(document.body).toHaveFocus();
    expect(trigger).not.toHaveFocus();
  });

  it('closes when clicking outside', async () => {
    mockAnonymous();
    renderAt('/kirish');
    await openSwitcher();
    await user.click(screen.getByRole('heading', { name: 'Kirish' }));
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(document.documentElement.lang).toBe('uz');
  });

  it('shows a server error in the chosen language', async () => {
    mockAnonymous();
    renderAt('/kirish');
    await openSwitcher();
    await user.click(screen.getByRole('button', { name: 'Русский' }));
    await user.type(await screen.findByLabelText('Номер телефона'), '90 123 45 67');
    await user.type(screen.getByLabelText('Пароль'), 'xato-parol');
    await user.click(screen.getByRole('button', { name: 'Войти' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(dictionaries.ru.errors.BAD_CREDENTIALS);
  });

  it('sits next to the logout button on inner pages', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url === '/api/auth/me'
        ? json(200, { user: customer })
        : json(404, { code: 'NOT_FOUND', message: 'Topilmadi' }),
    );
    renderAt('/mijoz');
    const logout = await screen.findByRole('button', { name: 'Chiqish' });
    const header = logout.closest('header')!;
    expect(within(header).getByRole('button', { name: "Til: O'zbekcha" })).toBeInTheDocument();
    expect(within(header).getByRole('button', { name: "Tungi ko'rinish" })).toBeInTheDocument();
    await user.click(within(header).getByRole('button', { name: "Til: O'zbekcha" }));
    await user.click(screen.getByRole('button', { name: 'English' }));
    expect(await screen.findByText('Hello, Ali Valiyev')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Electrician/ })).toBeInTheDocument();
  });
});
