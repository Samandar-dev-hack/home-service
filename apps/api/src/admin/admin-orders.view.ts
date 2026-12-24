import {
  OrderStatus,
  PaymentMethod,
  Prisma,
  PriceKind,
  Role,
  ServiceCategory,
  TimeSlot,
} from '@prisma/client';
import {
  AFTER_CARE_INCLUDE,
  QuoteView,
  ReviewView,
  WORK_PHOTOS_INCLUDE,
  latestWarrantyId,
  toQuote,
  toReview,
} from '../orders/order.view';
import { PERSON_SELECT, Person, toPerson } from '../common/person';

export const WAIT_MINUTES = 15;
const MINUTE = 60_000;

export const ADMIN_SUMMARY_INCLUDE = {
  customer: { select: PERSON_SELECT },
  master: { select: PERSON_SELECT },
} satisfies Prisma.OrderInclude;

export const ADMIN_DETAIL_INCLUDE = {
  ...ADMIN_SUMMARY_INCLUDE,
  ...WORK_PHOTOS_INCLUDE,
  ...AFTER_CARE_INCLUDE,
  events: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { status: true, createdAt: true, note: true, actor: { select: { role: true } } },
  },
} satisfies Prisma.OrderInclude;

type SummaryRow = Prisma.OrderGetPayload<{ include: typeof ADMIN_SUMMARY_INCLUDE }>;
type DetailRow = Prisma.OrderGetPayload<{ include: typeof ADMIN_DETAIL_INCLUDE }>;

export type AdminOrderSummary = {
  id: number;
  serviceKey: string;
  category: ServiceCategory;
  status: OrderStatus;
  urgent: boolean;
  timeSlot: TimeSlot;
  visitStart: string | null;
  priceKind: PriceKind;
  total: number;
  districtId: number;
  createdAt: string;
  waitingMinutes: number | null;
  customer: Person;
  master: Person | null;
  quote: QuoteView | null;
  paymentMethod: PaymentMethod;
  warrantyOf: number | null;
};

export type AdminOrderDetail = AdminOrderSummary & {
  addressText: string;
  contactPhone: string | null;
  latitude: number | null;
  longitude: number | null;
  description: string;
  baseAmount: number;
  surcharge: number;
  materialsAmount: number | null;
  platformFee: number | null;
  feePaidAt: string | null;
  paidAmount: number | null;
  masterNote: string | null;
  cancelReason: string | null;
  etaMinutes: number | null;
  review: ReviewView | null;
  warrantyOrderId: number | null;
  workPhotos: Array<{ id: number }>;
  events: Array<{ status: OrderStatus; createdAt: string; note: string | null; actorRole: Role | null }>;
};

export function waitCutoff(now: Date): Date {
  return new Date(now.getTime() - WAIT_MINUTES * MINUTE);
}

export function toAdminSummary(order: SummaryRow, now: Date): AdminOrderSummary {
  return {
    id: order.id,
    serviceKey: order.serviceKey,
    category: order.category,
    status: order.status,
    urgent: order.urgent,
    timeSlot: order.timeSlot,
    visitStart: order.visitStart ? order.visitStart.toISOString() : null,
    priceKind: order.priceKind,
    total: order.total,
    districtId: order.districtId,
    createdAt: order.createdAt.toISOString(),
    waitingMinutes:
      order.status === 'NEW' ? Math.floor((now.getTime() - order.createdAt.getTime()) / MINUTE) : null,
    customer: toPerson(order.customer),
    master: order.master ? toPerson(order.master) : null,
    quote: toQuote(order),
    paymentMethod: order.paymentMethod,
    warrantyOf: order.warrantyOfId,
  };
}

export function toAdminDetail(order: DetailRow, now: Date): AdminOrderDetail {
  return {
    ...toAdminSummary(order, now),
    addressText: order.addressText,
    contactPhone: order.contactPhone,
    latitude: order.latitude,
    longitude: order.longitude,
    description: order.description,
    baseAmount: order.baseAmount,
    surcharge: order.surcharge,
    materialsAmount: order.materialsAmount,
    platformFee: order.platformFee,
    feePaidAt: order.feePaidAt ? order.feePaidAt.toISOString() : null,
    paidAmount: order.paidAmount,
    masterNote: order.masterNote,
    cancelReason: order.cancelReason,
    etaMinutes: order.etaMinutes,
    review: toReview(order),
    warrantyOrderId: latestWarrantyId(order),
    workPhotos: order.workPhotos.map((photo) => ({ id: photo.id })),
    events: order.events.map((event) => ({
      status: event.status,
      createdAt: event.createdAt.toISOString(),
      note: event.note,
      actorRole: event.actor?.role ?? null,
    })),
  };
}
