import { screen, within } from '@testing-library/react';
import { Outlet } from 'react-router';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { AppProviders } from '../AppProviders';
import { uz } from '../i18n/uz';
import { customer, json, mockApi, renderAt, stubFetch } from '../testing';
import { RouteError } from './RouteError';

let fetchMock: Mock;
const guest = { 'GET /auth/me': () => json(401, { code: 'UNAUTHENTICATED', message: 'x' }) };

function Broken(): never {
  throw new Error('broken');
}

describe('site menu on the remaining pages', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('wraps the 404 page in the site menu and footer on computers', async () => {
    mockApi(fetchMock, guest);
    renderAt('/bunday-sahifa-yoq');
    await screen.findByRole('heading', { level: 1, name: uz.notFound.title });
    expect(screen.getByRole('navigation', { name: uz.site.nav.label, hidden: true })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo', { hidden: true })).toBeInTheDocument();
  });

  it('gives the welcome page the customer menu on computers', async () => {
    mockApi(fetchMock, {}, customer);
    renderAt('/salom');
    const link = await screen.findByRole('link', { name: uz.nav.orders, hidden: true });
    expect(link.closest('nav')).toHaveAttribute('aria-label', uz.site.nav.label);
  });

  it('keeps the site menu on our error page inside the app', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockApi(fetchMock, guest);
    renderAt('/', [
      {
        element: (
          <AppProviders>
            <Outlet />
          </AppProviders>
        ),
        children: [{ errorElement: <RouteError chrome />, children: [{ path: '/', element: <Broken /> }] }],
      },
    ]);
    expect(await screen.findByRole('heading', { name: uz.routeError.title })).toBeInTheDocument();
    const menu = screen.getByRole('navigation', { name: uz.site.nav.label, hidden: true });
    expect(
      within(menu.closest('header')!).getByRole('link', { name: uz.common.appName, hidden: true }),
    ).toBeInTheDocument();
  });
});
