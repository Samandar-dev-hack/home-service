import type { CategorySlug } from '../catalog/categories';
import type { PriceKind } from '../catalog/pricing';

export const orderStatuses = [
  'NEW',
  'ASSIGNED',
  'ACCEPTED',
  'ON_THE_WAY',
  'IN_PROGRESS',
  'DONE_BY_MASTER',
  'CONFIRMED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof orderStatuses)[number];

export type QuoteStatus = 'SENT' | 'APPROVED' | 'DECLINED';

export const paymentMethods = ['CASH', 'CARD'] as const;

export type PaymentMethod = (typeof paymentMethods)[number];

export type OrderQuote = { amount: number; note: string; status: QuoteStatus; sentAt: string };

export type OrderReview = { stars: number; comment: string | null; createdAt: string };

export type TimeSlot = 'ASAP' | 'TODAY' | 'TOMORROW' | 'SCHEDULED';

export type Visit = { date: string; startHour: number };

export type Address = {
  id: number;
  districtId: number;
  street: string;
  house: string;
  apartment: string | null;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type NewAddress = {
  districtId: number;
  street: string;
  house: string;
  apartment?: string;
  landmark?: string;
  latitude?: number;
  longitude?: number;
};

export type GeoSource = 'osm' | 'yandex';

export type ReversePlace = { districtId: number | null; street: string | null; source?: GeoSource };

export type OrderSummary = {
  id: number;
  serviceKey: string;
  category: CategorySlug;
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
  quote: OrderQuote | null;
  paymentMethod: PaymentMethod;
  warrantyOf: number | null;
};

export type OrderDetail = OrderSummary & {
  description: string;
  events: Array<{ status: OrderStatus; createdAt: string }>;
  photos: Array<{ id: number }>;
  workPhotos: Array<{ id: number }>;
  review: OrderReview | null;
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
  canConfirm: boolean;
  materialsAmount: number | null;
  paidAmount: number | null;
  masterNote: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type ReviewInput = { stars: number; comment?: string };

export type CreateOrderInput = {
  serviceKey: string;
  urgent: boolean;
  timeSlot: 'ASAP' | 'SCHEDULED';
  visit?: Visit;
  clientKey: string;
  phone: string;
  paymentMethod: PaymentMethod;
  addressId?: number;
  address?: NewAddress & { save?: boolean };
};
