import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import { mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

describe('customer home', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    mockApi(fetchMock, {});
  });

  it('shows three trust points', async () => {
    renderAt('/mijoz');
    const trust = await screen.findByRole('list', { name: 'Nega biz' });
    expect(
      within(trust)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Mijoz uchun bepul', 'Narxni usta joyida aytadi', 'Usta shaxsan tekshirilgan']);
  });

  it('shows how ordering works in three steps', async () => {
    renderAt('/mijoz');
    const how = await screen.findByRole('list', { name: 'Qanday ishlaydi' });
    expect(
      within(how)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['1Xizmatni tanlaysiz', '2Usta qabul qiladi', '3Ish tugagach tasdiqlaysiz']);
  });

  it('leads the urgent call through choosing a section to the list without a surcharge', async () => {
    const router = renderAt('/mijoz');
    const urgent = await screen.findByRole('link', { name: /^Shoshilinch chaqiruv/ });
    expect(urgent).toHaveAttribute('href', '/mijoz/shoshilinch');
    await user.click(urgent);
    expect(
      await screen.findByRole('heading', { name: 'Shoshilinch chaqiruv', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Elektrik/ })).toHaveAttribute(
      'href',
      '/mijoz/xizmat/elektr?shoshilinch=1',
    );
    await user.click(screen.getByRole('link', { name: /^Santexnik/ }));
    expect(router.state.location.pathname).toBe('/mijoz/xizmat/santexnika');
    expect(
      await screen.findByText('Shoshilinch chaqiruv: usta navbatda birinchi keladi'),
    ).toBeInTheDocument();
    expect(screen.getByRole('main').textContent).not.toMatch(/30%|so'm/);
  });

  it('has a bottom menu that marks the current page', async () => {
    renderAt('/mijoz');
    const menu = await screen.findByRole('navigation', { name: 'Asosiy menyu' });
    const home = within(menu).getByRole('link', { name: 'Bosh sahifa' });
    const orders = within(menu).getByRole('link', { name: 'Buyurtmalar' });
    const profile = within(menu).getByRole('link', { name: 'Profil' });
    expect(home).toHaveAttribute('href', '/mijoz');
    expect(orders).toHaveAttribute('href', '/mijoz/buyurtmalar');
    expect(profile).toHaveAttribute('href', '/mijoz/profil');
    expect(home).toHaveAttribute('aria-current', 'page');
    expect(orders).not.toHaveAttribute('aria-current');
  });

  it('marks Buyurtmalar in the menu on the orders page', async () => {
    mockApi(fetchMock, { 'GET /orders': { orders: [] } });
    renderAt('/mijoz/buyurtmalar');
    const menu = await screen.findByRole('navigation', { name: 'Asosiy menyu' });
    expect(within(menu).getByRole('link', { name: 'Buyurtmalar' })).toHaveAttribute('aria-current', 'page');
    expect(within(menu).getByRole('link', { name: 'Bosh sahifa' })).not.toHaveAttribute('aria-current');
  });
});
