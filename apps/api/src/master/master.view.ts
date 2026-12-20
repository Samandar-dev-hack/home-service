import { MasterStatus, OrderStatus, Prisma, PriceKind, ServiceCategory, TimeSlot } from '@prisma/client';
import { QuoteView, WORK_PHOTOS_INCLUDE, toQuote } from '../orders/order.view';
import { ACTIVE_STATUSES } from './master-access';

export const PROFILE_INCLUDE = {
  districts: { orderBy: { districtId: 'asc' }, select: { districtId: true } },
  documents: { orderBy: { id: 'asc' }, select: { id: true } },
} satisfies Prisma.MasterProfileInclude;

export const ADMIN_MASTER_INCLUDE = {
  ...PROFILE_INCLUDE,
  user: { select: { fullName: true, phone: true } },
} satisfies Prisma.MasterProfileInclude;

export const AVAILABLE_INCLUDE = {
  photos: { orderBy: { id: 'asc' }, select: { id: true } },
} satisfies Prisma.OrderInclude;

export const MASTER_ORDER_INCLUDE = {
  events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: { status: true, createdAt: true } },
  photos: { orderBy: { id: 'asc' }, select: { id: true } },
  ...WORK_PHOTOS_INCLUDE,
  customer: { select: { fullName: true, phone: true } },
} satisfies Prisma.OrderInclude;

type ProfileRow = Prisma.MasterProfileGetPayload<{ include: typeof PROFILE_INCLUDE }>;
type AdminMasterRow = Prisma.MasterProfileGetPayload<{ include: typeof ADMIN_MASTER_INCLUDE }>;
type AvailableRow = Prisma.OrderGetPayload<{ include: typeof AVAILABLE_INCLUDE }>;
type OrderRow = Prisma.OrderGetPayload<object>;
type MasterOrderRow = Prisma.OrderGetPayload<{ include: typeof MASTER_ORDER_INCLUDE }>;

export type MasterProfileView = {
  status: MasterStatus;
  categories: ServiceCategory[];
  districtIds: number[];
  about: string;
  documents: Array<{ id: number }>;
  appliedAt: string | null;
};

export type AdminMasterView = MasterProfileView & { userId: number; fullName: string; phone: string };

export type AvailableOrder = {
  id: number;
  serviceKey: string;
  category: ServiceCategory;
  urgent: boolean;
  timeSlot: TimeSlot;
  visitStart: string | null;
  priceKind: PriceKind;
  total: number;
  districtId: number;
  description: string;
  photos: Array<{ id: number }>;
  distanceKm: number | null;
  createdAt: string;
};

export type MasterOrderSummary = {
  id: number;
  serviceKey: string;
  category: ServiceCategory;
  status: OrderStatus;
  urgent: boolean;
  timeSlot: TimeSlot;
  visitStart: string | null;
  total: number;
  districtId: number;
  createdAt: string;
};

export type MasterOrder = MasterOrderSummary & {
  priceKind: PriceKind;
  baseAmount: number;
  surcharge: number;
  description: string;
  addressText: string | null;
  latitude: number | null;
  longitude: number | null;
  customer: { fullName: string; phone: string | null };
  photos: Array<{ id: number }>;
  workPhotos: Array<{ id: number }>;
  quote: QuoteView | null;
  events: Array<{ status: OrderStatus; createdAt: string }>;
  etaMinutes: number | null;
  etaSetAt: string | null;
  materialsAmount: number | null;
  masterNote: string | null;
};

export function toProfile(profile: ProfileRow): MasterProfileView {
  return {
    status: profile.status,
    categories: profile.categories,
    districtIds: profile.districts.map((district) => district.districtId),
    about: profile.about,
    documents: profile.documents.map((document) => ({ id: document.id })),
    appliedAt: profile.appliedAt ? profile.appliedAt.toISOString() : null,
  };
}

export function toAdminMaster(profile: AdminMasterRow): AdminMasterView {
  return {
    userId: profile.userId,
    fullName: profile.user.fullName,
    phone: profile.user.phone,
    ...toProfile(profile),
  };
}

export function toAvailable(order: AvailableRow, distanceKm: number | null): AvailableOrder {
  return {
    id: order.id,
    serviceKey: order.serviceKey,
    category: order.category,
    urgent: order.urgent,
    timeSlot: order.timeSlot,
    visitStart: order.visitStart ? order.visitStart.toISOString() : null,
    priceKind: order.priceKind,
    total: order.total,
    districtId: order.districtId,
    description: order.description,
    photos: order.photos.map((photo) => ({ id: photo.id })),
    distanceKm,
    createdAt: order.createdAt.toISOString(),
  };
}

export function toMasterSummary(order: OrderRow): MasterOrderSummary {
  return {
    id: order.id,
    serviceKey: order.serviceKey,
    category: order.category,
    status: order.status,
    urgent: order.urgent,
    timeSlot: order.timeSlot,
    visitStart: order.visitStart ? order.visitStart.toISOString() : null,
    total: order.total,
    districtId: order.districtId,
    createdAt: order.createdAt.toISOString(),
  };
}

export function toMasterOrder(order: MasterOrderRow): MasterOrder {
  const hidden = order.status === 'CANCELLED' || order.status === 'ASSIGNED';
  return {
    ...toMasterSummary(order),
    priceKind: order.priceKind,
    baseAmount: order.baseAmount,
    surcharge: order.surcharge,
    description: order.description,
    addressText: hidden ? null : order.addressText,
    latitude: hidden ? null : order.latitude,
    longitude: hidden ? null : order.longitude,
    customer: {
      fullName: order.customer.fullName,
      phone: hidden ? null : (order.contactPhone ?? order.customer.phone),
    },
    photos: order.photos.map((photo) => ({ id: photo.id })),
    workPhotos: order.workPhotos.map((photo) => ({ id: photo.id })),
    quote: toQuote(order),
    events: order.events.map((event) => ({ status: event.status, createdAt: event.createdAt.toISOString() })),
    etaMinutes: order.etaMinutes,
    etaSetAt: order.etaSetAt ? order.etaSetAt.toISOString() : null,
    materialsAmount: order.materialsAmount,
    masterNote: order.masterNote,
  };
}

export function isActive(status: OrderStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}
