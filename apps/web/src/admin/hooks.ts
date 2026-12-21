import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type { MasterStatus } from '../auth/types';
import type { CategorySlug } from '../catalog/categories';
import type { PriceKind } from '../catalog/pricing';
import { ORDER_REFRESH_MS } from '../orders/hooks';
import type { Rating } from '../master/types';
import type { OrderQuote, OrderReview, OrderStatus, TimeSlot } from '../orders/types';

export type Overview = {
  customers: number;
  masters: number;
  pendingMasters: number;
  newOrders: number;
  waitingOrders: number;
  openComplaints: number;
  unpaidFees: number;
};

export type Person = { id: number; fullName: string; phone: string | null };

export type Contact = { id: number; fullName: string; phone: string };

export type AdminOrderSummary = {
  id: number;
  serviceKey: string;
  category: CategorySlug;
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
  quote: OrderQuote | null;
  warrantyOf: number | null;
};

export type ActorRole = 'CUSTOMER' | 'MASTER' | 'ADMIN';

export type AdminOrderEvent = {
  status: OrderStatus;
  createdAt: string;
  note: string | null;
  actorRole: ActorRole | null;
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
  masterNote: string | null;
  cancelReason: string | null;
  etaMinutes: number | null;
  review: OrderReview | null;
  warrantyOrderId: number | null;
  workPhotos: Array<{ id: number }>;
  events: AdminOrderEvent[];
};

export type Candidate = Contact & { active: number };

export type OrderFilter = 'ALL' | 'WAITING' | OrderStatus;

export type AdminService = {
  key: string;
  category: CategorySlug;
  priceKind: PriceKind;
  amount: number | null;
  active: boolean;
  sortOrder: number;
};

export type ServiceInput = { priceKind: PriceKind; amount: number | null; active: boolean };

export type AdminUser = Contact & { role: 'CUSTOMER' | 'MASTER'; createdAt: string };

export type AdminMaster = {
  userId: number;
  fullName: string;
  phone: string;
  status: MasterStatus;
  categories: CategorySlug[];
  districtIds: number[];
  about: string;
  documents: Array<{ id: number }>;
  appliedAt: string | null;
  rating: Rating;
};

export type ComplaintKind = 'TEXT' | 'LOW_RATING';

export type ComplaintFilter = 'open' | 'resolved';

export type AdminComplaint = {
  id: number;
  kind: ComplaintKind;
  orderId: number;
  serviceKey: string;
  customer: Person;
  master: Person | null;
  text: string | null;
  stars: number | null;
  createdAt: string;
  resolvedAt: string | null;
};

export type PaymentOrder = {
  id: number;
  serviceKey: string;
  confirmedAt: string | null;
  workAmount: number;
  platformFee: number;
  feePaidAt: string | null;
};

export type MasterPayments = { master: Person; unpaidTotal: number; orders: PaymentOrder[] };

export type MasterDecision = 'approve' | 'reject';

const OVERVIEW_KEY = ['admin-overview'];
const MASTERS_KEY = ['admin-masters'];
const ORDERS_KEY = ['admin-orders'];
const ORDER_LISTS_KEY = [...ORDERS_KEY, 'list'];
const SERVICES_KEY = ['admin-services'];
const USERS_KEY = ['admin-users'];
const COMPLAINTS_KEY = ['admin-complaints'];
const PAYMENTS_KEY = ['admin-payments'];

export const WAITING_MINUTES = 15;

export const PRICE_MIN = 1000;
export const PRICE_MAX = 50_000_000;
const PRICE_STEP = 1000;

export function isPriceValid(kind: PriceKind, amount: number | null): boolean {
  if (kind === 'ON_SITE') {
    return true;
  }
  return (
    amount !== null &&
    Number.isInteger(amount) &&
    amount >= PRICE_MIN &&
    amount <= PRICE_MAX &&
    amount % PRICE_STEP === 0
  );
}

export function isWaitingLong(order: AdminOrderSummary): boolean {
  return order.status === 'NEW' && order.waitingMinutes !== null && order.waitingMinutes >= WAITING_MINUTES;
}

export function canAdminCancel(status: OrderStatus): boolean {
  return status !== 'CONFIRMED' && status !== 'CANCELLED';
}

export function useAdminOverview() {
  return useQuery({
    queryKey: OVERVIEW_KEY,
    retry: false,
    queryFn: () => api<Overview>('/admin/overview'),
  });
}

export function useAdminMasters(status: MasterStatus) {
  return useQuery({
    queryKey: [...MASTERS_KEY, status],
    queryFn: async () =>
      (await api<{ masters: AdminMaster[] }>(`/admin/masters?${new URLSearchParams({ status })}`)).masters,
  });
}

export function useDecideMaster() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, decision }: { userId: number; decision: MasterDecision }) =>
      (await api<{ master: AdminMaster }>(`/admin/masters/${userId}/${decision}`, { method: 'POST' })).master,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: MASTERS_KEY }),
        queryClient.invalidateQueries({ queryKey: OVERVIEW_KEY }),
      ]),
  });
}

export function masterDocumentUrl(userId: number, documentId: number): string {
  return `/api/admin/masters/${userId}/documents/${documentId}`;
}

function ordersPath(filter: OrderFilter): string {
  if (filter === 'ALL') {
    return '/admin/orders';
  }
  if (filter === 'WAITING') {
    return '/admin/orders?waiting=1';
  }
  return `/admin/orders?${new URLSearchParams({ status: filter })}`;
}

export function useAdminOrders(filter: OrderFilter) {
  return useQuery({
    queryKey: [...ORDER_LISTS_KEY, filter],
    refetchInterval: ORDER_REFRESH_MS,
    queryFn: async () => (await api<{ orders: AdminOrderSummary[] }>(ordersPath(filter))).orders,
  });
}

export function useAdminOrder(id: number) {
  return useQuery({
    queryKey: [...ORDERS_KEY, id],
    enabled: Number.isInteger(id) && id > 0,
    refetchInterval: ORDER_REFRESH_MS,
    retry: false,
    queryFn: async () => (await api<{ order: AdminOrderDetail }>(`/admin/orders/${id}`)).order,
  });
}

export function useOrderCandidates(id: number, enabled: boolean) {
  return useQuery({
    queryKey: [...ORDERS_KEY, id, 'candidates'],
    enabled,
    queryFn: async () => (await api<{ masters: Candidate[] }>(`/admin/orders/${id}/candidates`)).masters,
  });
}

function useOrderChange<T>(id: number, send: (input: T) => Promise<AdminOrderDetail>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: (order) => {
      queryClient.setQueryData([...ORDERS_KEY, id], order);
      void queryClient.invalidateQueries({ queryKey: OVERVIEW_KEY });
      return queryClient.invalidateQueries({ queryKey: ORDER_LISTS_KEY });
    },
    onError: () => queryClient.invalidateQueries({ queryKey: [...ORDERS_KEY, id] }),
  });
}

export function useAssignOrder(id: number) {
  return useOrderChange(
    id,
    async (masterId: number) =>
      (
        await api<{ order: AdminOrderDetail }>(`/admin/orders/${id}/assign`, {
          method: 'POST',
          body: { masterId },
        })
      ).order,
  );
}

export function useAdminCancelOrder(id: number) {
  return useOrderChange(
    id,
    async (reason: string) =>
      (
        await api<{ order: AdminOrderDetail }>(`/admin/orders/${id}/cancel`, {
          method: 'POST',
          body: { reason },
        })
      ).order,
  );
}

export function useAdminComplaints(filter: ComplaintFilter) {
  return useQuery({
    queryKey: [...COMPLAINTS_KEY, filter],
    queryFn: async () =>
      (
        await api<{ complaints: AdminComplaint[] }>(
          `/admin/complaints?${new URLSearchParams({ status: filter })}`,
        )
      ).complaints,
  });
}

export function useResolveComplaint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) =>
      (await api<{ complaint: AdminComplaint }>(`/admin/complaints/${id}/resolve`, { method: 'POST' }))
        .complaint,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: COMPLAINTS_KEY }),
        queryClient.invalidateQueries({ queryKey: OVERVIEW_KEY }),
      ]),
  });
}

export function useUnpaidFees() {
  return useQuery({
    queryKey: [...PAYMENTS_KEY, 'unpaid'],
    queryFn: async () => (await api<{ masters: MasterPayments[] }>('/admin/payments?unpaid=1')).masters,
  });
}

export function useMarkFeePaid() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (orderId: number) =>
      (
        await api<{ order: { id: number; platformFee: number; feePaidAt: string | null } }>(
          `/admin/orders/${orderId}/fee-paid`,
          { method: 'POST' },
        )
      ).order,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: PAYMENTS_KEY }),
        queryClient.invalidateQueries({ queryKey: OVERVIEW_KEY }),
      ]),
  });
}

export function useAdminServices() {
  return useQuery({
    queryKey: SERVICES_KEY,
    queryFn: async () => (await api<{ services: AdminService[] }>('/admin/services')).services,
  });
}

export function useSaveService(key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ServiceInput) =>
      (await api<{ service: AdminService }>(`/admin/services/${key}`, { method: 'PATCH', body: input }))
        .service,
    onSuccess: (service) => {
      queryClient.setQueryData<AdminService[]>(SERVICES_KEY, (services) =>
        services?.map((item) => (item.key === service.key ? service : item)),
      );
      return queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
  });
}

export function useAdminUsers(query: string) {
  return useQuery({
    queryKey: [...USERS_KEY, query],
    queryFn: async () =>
      (await api<{ users: AdminUser[] }>(`/admin/users?${new URLSearchParams({ q: query })}`)).users,
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: async (userId: number) =>
      (await api<{ password: string }>(`/admin/users/${userId}/password`, { method: 'POST' })).password,
  });
}
