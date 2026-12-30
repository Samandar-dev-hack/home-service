import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi, type Mock } from 'vitest';
import type { SessionUser } from './auth/types';
import type {
  AdminMaster,
  AdminOrderDetail,
  AdminOrderSummary,
  AdminService,
  AdminUser,
} from './admin/hooks';
import { createQueryClient } from './api/queryClient';
import type { CatalogService, District } from './catalog/hooks';
import type { Dictionary } from './i18n';
import { en } from './i18n/en';
import { kk } from './i18n/kk';
import { ky } from './i18n/ky';
import type { LanguageCode } from './i18n/languages';
import { ru } from './i18n/ru';
import { tg } from './i18n/tg';
import { uz } from './i18n/uz';
import type { AvailableOrder, MasterOrder, MasterProfile } from './master/types';
import type { OrderDetail } from './orders/types';
import { appRoutes, panelRoutes } from './routes';

export const dictionaries: Record<LanguageCode, Dictionary> = { uz, kk, ky, tg, ru, en };

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const customer: SessionUser = {
  id: 1,
  phone: '+998901234567',
  fullName: 'Ali Valiyev',
  role: 'CUSTOMER',
  masterStatus: null,
  mustChangePassword: false,
};

export const masterUser: SessionUser = {
  id: 2,
  phone: '+998901112233',
  fullName: 'Jasur Karimov',
  role: 'MASTER',
  masterStatus: 'APPROVED',
  mustChangePassword: false,
};

export const adminUser: SessionUser = {
  id: 9,
  phone: '+998900000000',
  fullName: 'Admin',
  role: 'ADMIN',
  masterStatus: null,
  mustChangePassword: false,
};

export const catalog: CatalogService[] = [
  { key: 'elektrSocket', category: 'elektr', priceKind: 'FIXED', amount: 60000 },
  { key: 'elektrLamp', category: 'elektr', priceKind: 'FIXED', amount: 100000 },
  { key: 'elektrBreaker', category: 'elektr', priceKind: 'FIXED', amount: 80000 },
  { key: 'elektrWiring', category: 'elektr', priceKind: 'FIXED', amount: 100000 },
  { key: 'elektrLine', category: 'elektr', priceKind: 'FROM', amount: 150000 },
  { key: 'elektrOther', category: 'elektr', priceKind: 'ON_SITE', amount: null },
  { key: 'santexnikaTap', category: 'santexnika', priceKind: 'FIXED', amount: 100000 },
  { key: 'santexnikaLeak', category: 'santexnika', priceKind: 'FROM', amount: 120000 },
  { key: 'santexnikaToilet', category: 'santexnika', priceKind: 'FROM', amount: 150000 },
  { key: 'santexnikaHeater', category: 'santexnika', priceKind: 'FROM', amount: 250000 },
  { key: 'santexnikaClog', category: 'santexnika', priceKind: 'FIXED', amount: 100000 },
  { key: 'santexnikaOther', category: 'santexnika', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelSealant', category: 'kafel', priceKind: 'FIXED', amount: 150000 },
  { key: 'kafelReplace', category: 'kafel', priceKind: 'FROM', amount: 200000 },
  { key: 'kafelGrout', category: 'kafel', priceKind: 'FROM', amount: 200000 },
  { key: 'kafelBath', category: 'kafel', priceKind: 'FROM', amount: 450000 },
  { key: 'kafelLay', category: 'kafel', priceKind: 'FROM', amount: 550000 },
  { key: 'kafelBathtub', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelSink', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelToilet', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelWallToilet', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelMixer', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelMirror', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelOther', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'dezTarakan', category: 'dezinfeksiya', priceKind: 'FROM', amount: 300000 },
  { key: 'dezKlop', category: 'dezinfeksiya', priceKind: 'FROM', amount: 350000 },
  { key: 'dezRat', category: 'dezinfeksiya', priceKind: 'FROM', amount: 400000 },
  { key: 'dezInsects', category: 'dezinfeksiya', priceKind: 'FROM', amount: 300000 },
  { key: 'dezVirus', category: 'dezinfeksiya', priceKind: 'FROM', amount: 300000 },
  { key: 'dezOther', category: 'dezinfeksiya', priceKind: 'ON_SITE', amount: null },
];

export const districts: District[] = [
  { id: 1, slug: 'bektemir' },
  { id: 2, slug: 'chilonzor' },
  { id: 3, slug: 'mirobod' },
  { id: 12, slug: 'yunusobod' },
];

export function orderDetail(overrides: Partial<OrderDetail> = {}): OrderDetail {
  return {
    id: 9,
    serviceKey: 'elektrSocket',
    category: 'elektr',
    status: 'NEW',
    urgent: false,
    timeSlot: 'TODAY',
    visitStart: null,
    finalPrice: null,
    districtId: 2,
    addressText: 'Bunyodkor 12, 5-xonadon',
    createdAt: '2026-12-16T09:05:00.000Z',
    description: 'Rozetka uchqun chiqaryapti',
    events: [{ status: 'NEW', createdAt: '2026-12-16T09:05:00.000Z' }],
    photos: [],
    workPhotos: [],
    warrantyOf: null,
    review: null,
    canReview: false,
    canComplain: false,
    complaintOpen: false,
    warrantyOrderId: null,
    warrantyUntil: null,
    canCallWarranty: false,
    master: null,
    etaMinutes: null,
    etaSetAt: null,
    cancelReason: null,
    contactPhone: '+998901234567',
    canCancel: true,
    canConfirm: false,
    materialsAmount: null,
    paidAmount: null,
    masterNote: null,
    latitude: null,
    longitude: null,
    ...overrides,
  };
}

export function masterProfile(overrides: Partial<MasterProfile> = {}): MasterProfile {
  return {
    status: 'APPROVED',
    categories: ['elektr'],
    districtIds: [2],
    about: '10 yillik tajriba',
    homeRegion: null,
    homeDistrict: null,
    homeAddress: null,
    documents: [{ id: 1 }],
    appliedAt: '2026-12-16T08:00:00.000Z',
    rating: { average: null, count: 0 },
    subscription: { enabled: true, until: '2027-01-20T09:00:00.000Z', active: true, daysLeft: 27 },
    ...overrides,
  };
}

export function availableOrder(overrides: Partial<AvailableOrder> = {}): AvailableOrder {
  return {
    id: 9,
    serviceKey: 'elektrSocket',
    category: 'elektr',
    urgent: false,
    timeSlot: 'TODAY',
    visitStart: null,
    districtId: 2,
    description: 'Rozetka uchqun chiqaryapti',
    photos: [],
    distanceKm: 3.2,
    createdAt: '2026-12-16T09:05:00.000Z',
    ...overrides,
  };
}

export function masterOrder(overrides: Partial<MasterOrder> = {}): MasterOrder {
  return {
    id: 9,
    serviceKey: 'elektrSocket',
    category: 'elektr',
    status: 'ACCEPTED',
    urgent: false,
    timeSlot: 'TODAY',
    visitStart: null,
    finalPrice: null,
    districtId: 2,
    createdAt: '2026-12-16T09:05:00.000Z',
    warrantyOf: null,
    description: 'Rozetka uchqun chiqaryapti',
    addressText: 'Bunyodkor 12, 5-xonadon',
    latitude: 41.3385,
    longitude: 69.2853,
    customer: { fullName: 'Ali Valiyev', phone: '+998901234567' },
    photos: [],
    workPhotos: [],
    review: null,
    warrantyOrderId: null,
    events: [
      { status: 'NEW', createdAt: '2026-12-16T09:05:00.000Z' },
      { status: 'ACCEPTED', createdAt: '2026-12-16T09:10:00.000Z' },
    ],
    etaMinutes: null,
    etaSetAt: null,
    materialsAmount: null,
    masterNote: null,
    ...overrides,
  };
}

export function adminMaster(overrides: Partial<AdminMaster> = {}): AdminMaster {
  return {
    userId: 2,
    fullName: 'Jasur Karimov',
    phone: '+998901112233',
    status: 'PENDING',
    categories: ['elektr', 'santexnika'],
    districtIds: [2, 12],
    about: '10 yillik tajriba',
    homeRegion: null,
    homeDistrict: null,
    homeAddress: null,
    documents: [{ id: 5 }, { id: 6 }],
    appliedAt: '2026-12-16T08:00:00.000Z',
    rating: { average: null, count: 0 },
    verifiedAt: null,
    suspendedAt: null,
    suspendReason: null,
    activeOrders: 0,
    createdAt: '2026-12-15T07:30:00.000Z',
    subscription: { enabled: true, until: null, active: false, daysLeft: 0 },
    ...overrides,
  };
}

export function adminOrder(overrides: Partial<AdminOrderSummary> = {}): AdminOrderSummary {
  return {
    id: 9,
    serviceKey: 'elektrSocket',
    category: 'elektr',
    status: 'NEW',
    urgent: false,
    timeSlot: 'TODAY',
    visitStart: null,
    priceKind: 'FIXED',
    total: 60000,
    districtId: 2,
    createdAt: '2026-12-16T09:05:00.000Z',
    waitingMinutes: null,
    customer: { id: 1, fullName: 'Ali Valiyev', phone: '+998901234567' },
    master: null,
    quote: null,
    warrantyOf: null,
    ...overrides,
  };
}

export function adminOrderDetail(overrides: Partial<AdminOrderDetail> = {}): AdminOrderDetail {
  return {
    ...adminOrder(),
    addressText: 'Bunyodkor 12, 5-xonadon',
    contactPhone: '+998935556677',
    latitude: null,
    longitude: null,
    description: 'Rozetka uchqun chiqaryapti',
    baseAmount: 60000,
    surcharge: 0,
    materialsAmount: null,
    paidAmount: null,
    masterNote: null,
    cancelReason: null,
    etaMinutes: null,
    review: null,
    warrantyOrderId: null,
    workPhotos: [],
    events: [{ status: 'NEW', createdAt: '2026-12-16T09:05:00.000Z', note: null, actorRole: 'CUSTOMER' }],
    ...overrides,
  };
}

export function adminService(overrides: Partial<AdminService> = {}): AdminService {
  return {
    key: 'elektrSocket',
    category: 'elektr',
    priceKind: 'FIXED',
    amount: 60000,
    active: true,
    sortOrder: 1,
    ...overrides,
  };
}

export function adminUserRow(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id: 1,
    fullName: 'Ali Valiyev',
    phone: '+998901234567',
    role: 'CUSTOMER',
    createdAt: '2026-12-10T07:00:00.000Z',
    ...overrides,
  };
}

export type Handler = (init: RequestInit | undefined) => Response | Promise<Response>;

export const regions = [
  {
    slug: 'toshkent-viloyati',
    name: 'Toshkent viloyati',
    districts: [
      { slug: 'chirchiq-shahri', name: 'Chirchiq shahri' },
      { slug: 'zangiota-tumani', name: 'Zangiota tumani' },
    ],
  },
  {
    slug: 'toshkent-shahri',
    name: 'Toshkent shahri',
    districts: [{ slug: 'chilonzor-tumani', name: 'Chilonzor tumani' }],
  },
];

export function mockApi(
  fetchMock: Mock,
  handlers: Record<string, Handler | unknown>,
  me: SessionUser = customer,
) {
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const path = url.replace(/^\/api/, '');
    const handler = handlers[`${method} ${path}`];
    if (handler !== undefined) {
      return typeof handler === 'function' ? (handler as Handler)(init) : json(200, handler);
    }
    if (method === 'GET' && path === '/auth/me') {
      return json(200, { user: me });
    }
    if (method === 'GET' && path === '/catalog') {
      return json(200, { services: catalog });
    }
    if (method === 'GET' && path === '/districts') {
      return json(200, { districts });
    }
    if (method === 'GET' && path === '/regions') {
      return json(200, { regions });
    }
    return json(404, { code: 'NOT_FOUND', message: 'Topilmadi' });
  });
}

export function calls(fetchMock: Mock, method: string, path: string): RequestInit[] {
  return fetchMock.mock.calls
    .filter(
      ([url, init]) =>
        url === `/api${path}` && ((init as RequestInit | undefined)?.method ?? 'GET') === method,
    )
    .map(([, init]) => init as RequestInit);
}

export function bodyOf(init: RequestInit): unknown {
  return JSON.parse(String(init.body));
}

export function renderAt(path: string, routes = appRoutes) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={createQueryClient({ queries: { retry: false } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

export function renderPanel(path: string) {
  return renderAt(path, panelRoutes);
}

export function stubWidth(width: number): void {
  vi.stubGlobal('matchMedia', (query: string) => {
    const min = Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0);
    return {
      matches: query.includes('prefers-reduced-motion') || (query.includes('min-width') && width >= min),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
  });
}

export function stubFetch(): Mock {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export type PositionCallback = (position: {
  coords: { latitude: number; longitude: number; accuracy: number };
}) => void;

export type PositionErrorCallback = (error: { code: number; message: string }) => void;

export function stubGeolocation(): Mock {
  const getCurrentPosition = vi.fn();
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } });
  return getCurrentPosition;
}

export function unstubGeolocation(): void {
  Reflect.deleteProperty(window, 'isSecureContext');
  Reflect.deleteProperty(navigator, 'geolocation');
}

export function positionAt(latitude: number, longitude: number) {
  return (success: PositionCallback) => success({ coords: { latitude, longitude, accuracy: 12 } });
}

export function positionFails(code: number) {
  return (_success: PositionCallback, failure: PositionErrorCallback) => failure({ code, message: 'no' });
}
