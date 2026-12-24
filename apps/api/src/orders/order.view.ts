import {
  OrderStatus,
  PaymentMethod,
  Prisma,
  PriceKind,
  QuoteStatus,
  ServiceCategory,
  TimeSlot,
} from '@prisma/client';
import { PERSON_SELECT, livePhone } from '../common/person';
import { FINAL_STATUSES, complaintAllowed, reviewOpen, warrantyUntil } from './order.rules';

export const CANCELLABLE: readonly OrderStatus[] = ['NEW', 'ACCEPTED'];
const PHONE_VISIBLE: readonly OrderStatus[] = ['ACCEPTED', 'DONE_BY_MASTER', 'CONFIRMED'];

export const WORK_PHOTOS_INCLUDE = {
  workPhotos: { orderBy: { id: 'asc' }, select: { id: true } },
} satisfies Prisma.OrderInclude;

export const AFTER_CARE_INCLUDE = {
  review: { select: { stars: true, comment: true, createdAt: true } },
  warrantyOrders: { orderBy: { id: 'desc' }, take: 1, select: { id: true, status: true } },
} satisfies Prisma.OrderInclude;

export const ORDER_DETAIL_INCLUDE = {
  events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: { status: true, createdAt: true } },
  photos: { orderBy: { id: 'asc' }, select: { id: true } },
  ...WORK_PHOTOS_INCLUDE,
  ...AFTER_CARE_INCLUDE,
  master: { select: { ...PERSON_SELECT, masterProfile: { select: { verifiedAt: true, payoutCard: true } } } },
  complaints: { where: { kind: 'TEXT', resolvedAt: null }, select: { id: true } },
} satisfies Prisma.OrderInclude;

type OrderRow = Prisma.OrderGetPayload<object>;
type OrderDetailRow = Prisma.OrderGetPayload<{ include: typeof ORDER_DETAIL_INCLUDE }>;
type AfterCareRow = Prisma.OrderGetPayload<{ include: typeof AFTER_CARE_INCLUDE }>;

export type ReviewView = { stars: number; comment: string | null; createdAt: string };

export function toReview(order: Pick<AfterCareRow, 'review'>): ReviewView | null {
  const review = order.review;
  return review
    ? { stars: review.stars, comment: review.comment, createdAt: review.createdAt.toISOString() }
    : null;
}

export function latestWarrantyId(order: Pick<AfterCareRow, 'warrantyOrders'>): number | null {
  return order.warrantyOrders[0]?.id ?? null;
}

export type QuoteView = { amount: number; note: string; status: QuoteStatus; sentAt: string };

type QuoteFields = Pick<OrderRow, 'quoteAmount' | 'quoteNote' | 'quoteStatus' | 'quoteSentAt'>;

export function toQuote(order: QuoteFields): QuoteView | null {
  if (!order.quoteStatus || order.quoteAmount === null || order.quoteNote === null || !order.quoteSentAt) {
    return null;
  }
  return {
    amount: order.quoteAmount,
    note: order.quoteNote,
    status: order.quoteStatus,
    sentAt: order.quoteSentAt.toISOString(),
  };
}

export type OrderSummary = {
  id: number;
  serviceKey: string;
  category: ServiceCategory;
  status: OrderStatus;
  urgent: boolean;
  timeSlot: TimeSlot;
  visitStart: string | null;
  priceKind: PriceKind;
  baseAmount: number;
  surcharge: number;
  total: number;
  districtId: number;
  addressText: string;
  createdAt: string;
  quote: QuoteView | null;
  paymentMethod: PaymentMethod;
  warrantyOf: number | null;
};

export type OrderDetail = OrderSummary & {
  description: string;
  events: Array<{ status: OrderStatus; createdAt: string }>;
  photos: Array<{ id: number }>;
  workPhotos: Array<{ id: number }>;
  review: ReviewView | null;
  canReview: boolean;
  canComplain: boolean;
  complaintOpen: boolean;
  warrantyOrderId: number | null;
  warrantyUntil: string | null;
  canCallWarranty: boolean;
  master: { fullName: string; phone: string | null; verified: boolean; payoutCard: string | null } | null;
  etaMinutes: number | null;
  etaSetAt: string | null;
  cancelReason: string | null;
  contactPhone: string | null;
  canCancel: boolean;
  materialsAmount: number | null;
  masterNote: string | null;
  paidAmount: number | null;
  canConfirm: boolean;
  latitude: number | null;
  longitude: number | null;
};

export function toSummary(order: OrderRow): OrderSummary {
  return {
    id: order.id,
    serviceKey: order.serviceKey,
    category: order.category,
    status: order.status,
    urgent: order.urgent,
    timeSlot: order.timeSlot,
    visitStart: order.visitStart ? order.visitStart.toISOString() : null,
    priceKind: order.priceKind,
    baseAmount: order.baseAmount,
    surcharge: order.surcharge,
    total: order.total,
    districtId: order.districtId,
    addressText: order.addressText,
    createdAt: order.createdAt.toISOString(),
    quote: toQuote(order),
    paymentMethod: order.paymentMethod,
    warrantyOf: order.warrantyOfId,
  };
}

export function toDetail(order: OrderDetailRow, now = new Date()): OrderDetail {
  const showPhone = PHONE_VISIBLE.includes(order.status);
  const complaintOpen = order.complaints.length > 0;
  const until = warrantyUntil(order);
  const openWarranty = order.warrantyOrders.some((item) => !FINAL_STATUSES.includes(item.status));
  return {
    ...toSummary(order),
    description: order.description,
    events: order.events.map((event) => ({ status: event.status, createdAt: event.createdAt.toISOString() })),
    photos: order.photos.map((photo) => ({ id: photo.id })),
    workPhotos: order.workPhotos.map((photo) => ({ id: photo.id })),
    review: toReview(order),
    canReview: order.review === null && reviewOpen(order, now),
    canComplain: !complaintOpen && complaintAllowed(order, now),
    complaintOpen,
    warrantyOrderId: latestWarrantyId(order),
    warrantyUntil: until ? until.toISOString() : null,
    canCallWarranty: until !== null && now < until && !openWarranty,
    master: order.master
      ? {
          fullName: order.master.fullName,
          phone: showPhone ? livePhone(order.master) : null,
          verified: Boolean(order.master.masterProfile?.verifiedAt),
          payoutCard:
            showPhone && order.paymentMethod === 'CARD'
              ? (order.master.masterProfile?.payoutCard ?? null)
              : null,
        }
      : null,
    etaMinutes: order.etaMinutes,
    etaSetAt: order.etaSetAt ? order.etaSetAt.toISOString() : null,
    cancelReason: order.cancelReason,
    contactPhone: order.contactPhone,
    canCancel: CANCELLABLE.includes(order.status),
    materialsAmount: order.materialsAmount,
    masterNote: order.masterNote,
    paidAmount: order.paidAmount,
    canConfirm: order.status === 'DONE_BY_MASTER',
    latitude: order.latitude,
    longitude: order.longitude,
  };
}
