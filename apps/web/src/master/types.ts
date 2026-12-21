import type { MasterStatus } from '../auth/types';
import type { CategorySlug } from '../catalog/categories';
import type { PriceKind } from '../catalog/pricing';
import type { OrderQuote, OrderReview, OrderStatus, TimeSlot } from '../orders/types';

export type Rating = { average: number | null; count: number };

export type MasterDebt = { amount: number; limit: number; blocked: boolean };

export type MasterProfile = {
  status: MasterStatus;
  categories: CategorySlug[];
  districtIds: number[];
  about: string;
  documents: Array<{ id: number }>;
  appliedAt: string | null;
  rating: Rating;
  debt: MasterDebt;
};

export type MasterProfileInput = {
  districtIds: number[];
  about: string;
};

export type AvailableOrder = {
  id: number;
  serviceKey: string;
  category: CategorySlug;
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
  category: CategorySlug;
  status: OrderStatus;
  urgent: boolean;
  timeSlot: TimeSlot;
  visitStart: string | null;
  total: number;
  districtId: number;
  createdAt: string;
  warrantyOf: number | null;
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
  quote: OrderQuote | null;
  review: OrderReview | null;
  warrantyOrderId: number | null;
  events: Array<{ status: OrderStatus; createdAt: string }>;
  etaMinutes: number | null;
  etaSetAt: string | null;
  materialsAmount: number | null;
  masterNote: string | null;
};

export type EarningOrder = {
  id: number;
  serviceKey: string;
  confirmedAt: string | null;
  workAmount: number;
  materialsAmount: number | null;
  platformFee: number;
  net: number;
  feePaid: boolean;
};

export type Earnings = {
  orders: EarningOrder[];
  totals: { work: number; fees: number; net: number; unpaidFees: number };
};

export type Position = { latitude: number; longitude: number };

export type FinishInput = { note?: string; materialsAmount?: number };

export type QuoteInput = { amount: number; note: string };

export type MasterAction =
  | { action: 'accept' }
  | { action: 'decline'; body: { reason?: string } }
  | { action: 'on-the-way'; body: { etaMinutes: number } }
  | { action: 'quote'; body: QuoteInput }
  | { action: 'start' }
  | { action: 'finish'; body: FinishInput }
  | { action: 'release'; body: { reason: string } };
