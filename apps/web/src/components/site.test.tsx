import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { uz } from '../i18n/uz';
import { isPanelHost } from '../panel/host';
import { masterProfile, masterUser, mockApi, renderAt, renderPanel, stubFetch } from '../testing';

vi.mock('../panel/host', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../panel/host')>()),
  isPanelHost: vi.fn(() => false),
}));

let fetchMock: Mock;

function wrapperClass(element: HTMLElement): string {
  return element.parentElement?.className ?? '';
}

describe('desktop site chrome around app screens', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    vi.mocked(isPanelHost).mockReturnValue(false);
  });

  it('adds a site menu for computers and keeps the phone menus for phones', async () => {
    mockApi(fetchMock, { 'GET /orders': { orders: [] } });
    renderAt('/mijoz/buyurtmalar');
    const siteMenu = await screen.findByRole('navigation', { name: uz.site.nav.label, hidden: true });
    expect(within(siteMenu).getByRole('link', { name: uz.nav.orders, hidden: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const header = siteMenu.closest('header')!;
    expect(wrapperClass(header)).toContain('hidden');
    expect(wrapperClass(header)).toContain('lg:block');
    const tabs = screen.getByRole('navigation', { name: uz.nav.label });
    expect(wrapperClass(tabs)).toContain('lg:hidden');
    const phoneHeader = screen.getAllByRole('banner', { hidden: true }).find((banner) => banner !== header)!;
    expect(wrapperClass(phoneHeader)).toContain('lg:hidden');
    expect(screen.queryByRole('navigation', { name: uz.site.nav.label })).toBeNull();
  });

  it('has a footer with help, legal, warranty and masters links', async () => {
    mockApi(fetchMock, { 'GET /orders': { orders: [] } });
    renderAt('/mijoz/buyurtmalar');
    const footer = await screen.findByRole('contentinfo', { hidden: true });
    const hrefs = within(footer)
      .getAllByRole('link', { hidden: true })
      .map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(
      expect.arrayContaining(['/yordam', '/maxfiylik', '/shartlar', '/kafolat', '/ustalar-uchun']),
    );
  });

  it('shows no site menu or footer on the masters panel', async () => {
    vi.mocked(isPanelHost).mockReturnValue(true);
    mockApi(
      fetchMock,
      { 'GET /master/profile': { profile: masterProfile() }, 'GET /master/orders/available': { orders: [] } },
      masterUser,
    );
    renderPanel('/usta');
    await screen.findAllByRole('heading');
    expect(screen.queryByRole('navigation', { name: uz.site.nav.label, hidden: true })).toBeNull();
    expect(screen.queryByRole('contentinfo', { hidden: true })).toBeNull();
  });
});
