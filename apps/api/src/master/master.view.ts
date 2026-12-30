import { MasterStatus, OrderStatus, Prisma, ServiceCategory, TimeSlot } from '@prisma/client';
import {
  AFTER_CARE_INCLUDE,
  ReviewView,
  WORK_PHOTOS_INCLUDE,
  finalPrice,
  latestWarrantyId,
  toReview,
} from '../orders/order.view';
import { PERSON_SELECT, livePhone } from '../common/person';
import { SubscriptionView, subscriptionView } from './subscription';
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
  ...AFTER_CARE_INCLUDE,
  customer: { select: PERSON_SELECT },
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
  homeRegion: string | null;
  homeDistrict: string | null;
  homeAddress: string | null;
  documents: Array<{ id: number }>;
  appliedAt: string | null;
  rating: Rating;
};

export type OwnProfileView = MasterProfileView & { subscription: SubscriptionView };

export type Rating = { average: number | null; count: number };

export const NO_RATING: Rating = { average: null, count: 0 };

export function toRating(average: number | null, count: number): Rating {
  return { average: average === null ? null : Math.round(average * 10) / 10, count };
}

export type AdminMasterView = MasterProfileView & {
  userId: number;
  fullName: string;
  phone: string;
  verifiedAt: string | null;
  suspendedAt: string | null;
  suspendReason: string | null;
  activeOrders: number;
  subscription: SubscriptionView;
  createdAt: string;
};

export type SubscriptionPaymentView = {
  id: number;
  amount: number;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  createdBy: string | null;
};

export type AdminMasterDetail = AdminMasterView & { payments: SubscriptionPaymentView[] };

export type AvailableOrder = {
  id: number;
  serviceKey: string;
  category: ServiceCategory;
  urgent: boolean;
  timeSlot: TimeSlot;
  visitStart: string | null;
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
  finalPrice: number | null;
  districtId: number;
  createdAt: string;
  warrantyOf: number | null;
};

export type MasterOrder = MasterOrderSummary & {
  description: string;
  addressText: string | null;
  latitude: number | null;
  longitude: number | null;
  customer: { fullName: string; phone: string | null };
  photos: Array<{ id: number }>;
  workPhotos: Array<{ id: number }>;
  review: ReviewView | null;
  warrantyOrderId: number | null;
  events: Array<{ status: OrderStatus; createdAt: string }>;
  etaMinutes: number | null;
  etaSetAt: string | null;
  materialsAmount: number | null;
  masterNote: string | null;
};

export function toProfile(profile: ProfileRow, rating: Rating = NO_RATING): MasterProfileView {
  return {
    status: profile.status,
    categories: profile.categories,
    districtIds: profile.districts.map((district) => district.districtId),
    about: profile.about,
    homeRegion: profile.homeRegion,
    homeDistrict: profile.homeDistrict,
    homeAddress: profile.homeAddress,
    documents: profile.documents.map((document) => ({ id: document.id })),
    appliedAt: profile.appliedAt ? profile.appliedAt.toISOString() : null,
    rating,
  };
}

export function toAdminMaster(
  profile: AdminMasterRow,
  rating: Rating,
  activeOrders: number,
): AdminMasterView {
  return {
    userId: profile.userId,
    fullName: profile.user.fullName,
    phone: profile.user.phone,
    ...toProfile(profile, rating),
    verifiedAt: profile.verifiedAt ? profile.verifiedAt.toISOString() : null,
    suspendedAt: profile.suspendedAt ? profile.suspendedAt.toISOString() : null,
    suspendReason: profile.suspendReason,
    activeOrders,
    subscription: subscriptionView(profile.subscribedUntil),
    createdAt: profile.createdAt.toISOString(),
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
    finalPrice: finalPrice(order),
    districtId: order.districtId,
    createdAt: order.createdAt.toISOString(),
    warrantyOf: order.warrantyOfId,
  };
}

export function toMasterOrder(order: MasterOrderRow): MasterOrder {
  const hidden = order.status === 'CANCELLED';
  return {
    ...toMasterSummary(order),
    description: order.description,
    addressText: hidden ? null : order.addressText,
    latitude: hidden ? null : order.latitude,
    longitude: hidden ? null : order.longitude,
    customer: {
      fullName: order.customer.fullName,
      phone:
        hidden || livePhone(order.customer) === null ? null : (order.contactPhone ?? order.customer.phone),
    },
    photos: order.photos.map((photo) => ({ id: photo.id })),
    workPhotos: order.workPhotos.map((photo) => ({ id: photo.id })),
    review: toReview(order),
    warrantyOrderId: latestWarrantyId(order),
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
