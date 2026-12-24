import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '../AppProviders';
import { uz } from '../i18n/uz';
import { GuestSiteHeader } from './SiteHeader';

describe('site header bar', () => {
  it('keeps the menu on one line that scrolls instead of wrapping out of the bar', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AppProviders>
          <MemoryRouter>
            <GuestSiteHeader />
          </MemoryRouter>
        </AppProviders>
      </QueryClientProvider>,
    );
    const list = screen.getByRole('navigation', { name: uz.site.nav.label }).querySelector('ul')!;
    expect(list.className).not.toContain('flex-wrap');
    expect(list.className).toContain('overflow-x-auto');
    const bar = screen.getByRole('banner').firstElementChild as HTMLElement;
    expect(bar.className).toContain('min-h-[76px]');
    expect(bar.className).not.toMatch(/(^|\s)h-\[76px\]/);
  });
});

describe('site header links on the auth pages', () => {
  it('keeps the next page on the login link and hides the call button that points to this page', () => {
    const next = encodeURIComponent('/mijoz/buyurtma?xizmat=elektrSocket');
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AppProviders>
          <MemoryRouter initialEntries={[`/royxatdan-otish?next=${next}`]}>
            <GuestSiteHeader />
          </MemoryRouter>
        </AppProviders>
      </QueryClientProvider>,
    );
    expect(screen.getByRole('link', { name: uz.site.nav.login })).toHaveAttribute(
      'href',
      `/kirish?next=${next}`,
    );
    expect(screen.queryByRole('link', { name: uz.site.nav.call })).toBeNull();
  });
});
