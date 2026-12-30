import type { MasterStatus } from '../auth/types';
import type { CategorySlug } from '../catalog/categories';
import type { OrderReview, OrderStatus, TimeSlot } from '../orders/types';

export type Rating = { average: number | null; count: number };

export type Subscription = { enabled: boolean; until: string | null; active: boolean; daysLeft: number };

export type MasterProfile = {
  status: MasterStatus;
  categories: CategorySlug[];
  districtIds: number[];
  about: string;
  homeRegion: string | null;
  homeDistrict: string | null;
  homeAddress: string | null;
  documents: Array<{ id: number }>;
  appliedAt: string | null;
  rating: Rating;
  subscription: Subscription;
};

export type MasterProfileInput = {
  districtIds: number[];
  about: string;
};

export type MasterApplicationInput = MasterProfileInput & {
  categories: CategorySlug[];
  homeRegion: string;
  homeDistrict: string;
  homeAddress: string;
};

export type AvailableOrder = {
  id: number;
  serviceKey: string;
  category: CategorySlug;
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
  category: CategorySlug;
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
};

export type Earnings = {
  orders: EarningOrder[];
  totals: { work: number };
};

export type Position = { latitude: number; longitude: number };

export type FinishInput = { note?: string; materialsAmount?: number; amount?: number };

export type MasterAction =
  | { action: 'finish'; body: FinishInput }
  | { action: 'release'; body: { reason: string } };
