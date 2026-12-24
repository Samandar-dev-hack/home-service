import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import { adminUser, mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

describe('masters on the app site of the admin', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('links from the admin home to the masters page inside the app, with the pending count', async () => {
    mockApi(fetchMock, { 'GET /admin/overview': { customers: 3, masters: 2, pendingMasters: 4 } }, adminUser);
    renderAt('/admin');
    const link = await screen.findByRole('link', { name: /^Ustalar/ });
    expect(link).toHaveAttribute('href', '/admin/ustalar');
    await waitFor(() => expect(link).toHaveTextContent('4'));
  });

  it('keeps the other admin pages as links inside the app', async () => {
    mockApi(fetchMock, { 'GET /admin/overview': { customers: 3, masters: 2, pendingMasters: 0 } }, adminUser);
    renderAt('/admin');
    expect(await screen.findByRole('link', { name: /Buyurtmalar/ })).toHaveAttribute(
      'href',
      '/admin/buyurtmalar',
    );
    expect(screen.getByRole('link', { name: 'Foydalanuvchilar' })).toHaveAttribute(
      'href',
      '/admin/foydalanuvchilar',
    );
  });

  it('opens the masters list on the app site with the masters item marked in the side menu', async () => {
    mockApi(fetchMock, { 'GET /admin/masters': { masters: [] } }, adminUser);
    renderAt('/admin/ustalar/yangi');
    expect(await screen.findByRole('heading', { name: 'Yangi usta', level: 1 })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Panel menyusi', hidden: true });
    expect(within(nav).getByRole('link', { name: 'Ustalar', hidden: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
