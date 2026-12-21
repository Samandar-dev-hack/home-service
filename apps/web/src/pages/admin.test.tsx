import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import { adminUser, mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

describe('masters on the app site of the admin', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('links from the admin home to the masters panel on its own host, with the pending count', async () => {
    mockApi(fetchMock, { 'GET /admin/overview': { customers: 3, masters: 2, pendingMasters: 4 } }, adminUser);
    renderAt('/admin');
    const link = await screen.findByRole('link', { name: /Ustalar paneli/ });
    expect(link).toHaveAttribute('href', 'http://panel.localhost:3000/admin/ustalar');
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

  it('has no masters page on the app site any more', async () => {
    mockApi(fetchMock, {}, adminUser);
    renderAt('/admin/ustalar');
    expect(await screen.findByRole('heading', { name: 'Sahifa topilmadi', level: 1 })).toBeInTheDocument();
  });
});
