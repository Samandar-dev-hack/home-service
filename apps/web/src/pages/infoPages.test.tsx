import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import { uz } from '../i18n/uz';
import { json, mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const guest = { 'GET /auth/me': () => json(401, { code: 'UNAUTHENTICATED', message: 'Kiring' }) };

const pages = [
  ['/biz-haqimizda', uz.info.about.title],
  ['/qanday-ishlaydi', uz.info.how.title],
  ['/buyurtma-berish', uz.info.orderGuide.title],
  ['/ustalar-uchun', uz.info.masters.title],
  ['/kafolat', uz.info.warranty.title],
] as const;

describe('information pages', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it.each(pages)('%s opens for a guest with its title', async (path, title) => {
    mockApi(fetchMock, guest);
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  });

  it('lists every step of the work in order', async () => {
    mockApi(fetchMock, guest);
    renderAt('/qanday-ishlaydi');
    await screen.findByRole('heading', { level: 1, name: uz.info.how.title });
    const steps = within(screen.getByRole('main')).getAllByRole('list')[0];
    expect(within(steps).getAllByRole('listitem')).toHaveLength(uz.info.how.steps.length);
    expect(uz.info.how.steps.length).toBeGreaterThanOrEqual(6);
  });

  it('shows masters no fee or debt numbers', async () => {
    mockApi(fetchMock, guest);
    renderAt('/ustalar-uchun');
    await screen.findByRole('heading', { level: 1, name: uz.info.masters.title });
    const text = screen.getByRole('main').textContent ?? '';
    expect(text).not.toMatch(/15%|300 000|ulush/);
    expect(text).toContain('oylik abonement');
    expect(within(screen.getByRole('main')).getByText(uz.info.masters.steps[1])).toBeInTheDocument();
  });

  it('sends a guest to registration from the ordering guide', async () => {
    mockApi(fetchMock, guest);
    renderAt('/buyurtma-berish');
    const call = await screen.findByRole('link', { name: uz.site.nav.call });
    expect(call).toHaveAttribute('href', '/royxatdan-otish');
  });

  it('sends a customer to their home from the ordering guide', async () => {
    mockApi(fetchMock, {});
    renderAt('/buyurtma-berish');
    await screen.findByRole('heading', { level: 1, name: uz.info.orderGuide.title });
    const main = screen.getByRole('main');
    expect(await within(main).findByRole('link', { name: uz.site.nav.call })).toHaveAttribute(
      'href',
      '/mijoz',
    );
  });

  it('gives a signed-in customer their own menu on a public page', async () => {
    mockApi(fetchMock, {});
    renderAt('/kafolat');
    const menu = await screen.findByRole('navigation', { name: uz.site.nav.label, hidden: true });
    expect(await within(menu).findByRole('link', { name: uz.nav.orders, hidden: true })).toBeInTheDocument();
    expect(
      within(menu.closest('header')!).queryByRole('link', { name: uz.site.nav.login, hidden: true }),
    ).toBeNull();
  });
});

describe('information page facts', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    mockApi(fetchMock, guest);
  });

  it('tells first-time customers that ordering is free and the master names the price on site', async () => {
    renderAt('/buyurtma-berish');
    await screen.findByRole('heading', { level: 1, name: uz.info.orderGuide.title });
    const text = screen.getByRole('main').textContent ?? '';
    expect(text).toContain('Buyurtma berish bepul');
    expect(text).toContain('narxni joyida aytadi');
    expect(text).not.toMatch(/50 000|30%|naqd|karta/);
  });

  it('does not tell masters that every job gets a rating', async () => {
    renderAt('/ustalar-uchun');
    await screen.findByRole('heading', { level: 1, name: uz.info.masters.title });
    const text = screen.getByRole('main').textContent ?? '';
    expect(text).not.toContain('Har ishdan keyin mijoz baho beradi');
    expect(text).toContain('14 kun');
  });
});
