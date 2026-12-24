import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import type { MasterProfile } from '../master/types';
import {
  masterOrder,
  masterProfile,
  masterUser,
  mockApi,
  renderAt,
  stubFetch,
  type Handler,
} from '../testing';

let fetchMock: Mock;

function master(handlers: Record<string, Handler | unknown>, profile: MasterProfile = masterProfile()) {
  mockApi(fetchMock, { 'GET /master/profile': { profile }, ...handlers }, masterUser);
}

function plain(text: string | null | undefined): string {
  return (text ?? '').replace(/ /g, ' ');
}

describe('master rating and reviews', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the average stars and the count on the profile', async () => {
    master({}, masterProfile({ rating: { average: 4.3, count: 12 } }));
    renderAt('/usta/profil');
    const rating = await screen.findByRole('region', { name: 'Reyting' });
    expect(within(rating).getByRole('img', { name: 'Baho: 4,3 / 5' })).toBeInTheDocument();
    expect(rating).toHaveTextContent('4,3');
    expect(rating).toHaveTextContent('12 ta baho');
  });

  it('says when there is no rating yet', async () => {
    master({});
    renderAt('/usta/profil');
    const rating = await screen.findByRole('region', { name: 'Reyting' });
    expect(rating).toHaveTextContent("Hali baho yo'q");
  });

  it("shows the customer's review with the name on the order", async () => {
    master({
      'GET /master/orders/9': {
        order: masterOrder({
          status: 'CONFIRMED',
          review: { stars: 2, comment: 'Kech keldi', createdAt: '2026-12-16T13:00:00.000Z' },
        }),
      },
    });
    renderAt('/usta/buyurtmalar/9');
    const review = await screen.findByRole('region', { name: 'Mijoz bahosi' });
    expect(within(review).getByRole('img', { name: 'Baho: 2 / 5' })).toBeInTheDocument();
    expect(review).toHaveTextContent('Kech keldi');
    expect(review).toHaveTextContent('Ali Valiyev');
  });
});

describe('warranty orders for the master', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  const warranty = masterOrder({ id: 15, warrantyOf: 9 });

  it('marks a warranty order as free in the list', async () => {
    master({ 'GET /master/orders': { orders: [warranty] } });
    renderAt('/usta/buyurtmalar');
    const link = await screen.findByRole('link', { name: /Rozetka/ });
    expect(link).toHaveTextContent('Kafolat');
    expect(link).toHaveTextContent('Bepul — kafolat');
  });

  it('marks a warranty order as free on the order', async () => {
    master({ 'GET /master/orders/15': { order: warranty } });
    renderAt('/usta/buyurtmalar/15');
    expect(await screen.findByText('Bepul — kafolat')).toBeInTheDocument();
    expect(screen.getByText('Kafolat', { ignore: 'footer *, script, style' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Narx' })).not.toBeInTheDocument();
  });
});

describe('master earnings', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the work total and every confirmed order with no fee or net', async () => {
    master({
      'GET /master/earnings': {
        orders: [
          {
            id: 12,
            serviceKey: 'elektrSocket',
            confirmedAt: '2026-12-18T10:00:00.000Z',
            workAmount: 78000,
            materialsAmount: null,
          },
          {
            id: 8,
            serviceKey: 'elektrLamp',
            confirmedAt: '2026-12-17T10:00:00.000Z',
            workAmount: 100000,
            materialsAmount: 40000,
          },
        ],
        totals: { work: 178000 },
      },
    });
    renderAt('/usta/daromad');
    expect(await screen.findByRole('heading', { name: 'Daromadim', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Daromad' })).toHaveAttribute('aria-current', 'page');
    const rows = within(await screen.findByRole('list', { name: 'Bajarilgan ishlar' })).getAllByRole(
      'listitem',
    );
    const main = plain(screen.getByRole('main').textContent);
    expect(main).toContain("Jami ish haqi178 000 so'm");
    expect(main).not.toMatch(/Ulush|Sof|To'lanmagan|Platforma ulushi/);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Buyurtma №12');
    expect(plain(rows[0].textContent)).toContain("Ish haqi: 78 000 so'm");
    expect(plain(rows[1].textContent)).toContain("Material: 40 000 so'm");
    expect(within(rows[0]).getByRole('link')).toHaveAttribute('href', '/usta/buyurtmalar/12');
  });

  it('says when there is no finished work yet', async () => {
    master({
      'GET /master/earnings': { orders: [], totals: { work: 0 } },
    });
    renderAt('/usta/daromad');
    expect(await screen.findByText("Hali bajarilgan ish yo'q")).toBeInTheDocument();
  });
});
