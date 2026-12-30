import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, apiUpload } from '../api/client';
import { ORDER_REFRESH_MS } from '../orders/hooks';
import type {
  AvailableOrder,
  Earnings,
  MasterAction,
  MasterApplicationInput,
  MasterOrder,
  MasterOrderSummary,
  MasterProfile,
  MasterProfileInput,
  Position,
} from './types';

export const MASTER_PROFILE_KEY = ['master', 'profile'];
const AVAILABLE_KEY = ['master', 'available'];
const ORDERS_KEY = ['master', 'orders'];

export const MAX_WORK_PHOTOS = 4;

export function isApiCode(error: unknown, code: string): boolean {
  return error instanceof ApiError && error.code === code;
}

async function fetchMasterProfile(): Promise<MasterProfile> {
  return (await api<{ profile: MasterProfile }>('/master/profile')).profile;
}

export function useMasterProfile() {
  return useQuery({
    queryKey: MASTER_PROFILE_KEY,
    queryFn: fetchMasterProfile,
    refetchInterval: (query) => (query.state.data?.subscription?.active === false ? ORDER_REFRESH_MS : false),
  });
}

export function useMasterSubscription() {
  return useQuery({
    queryKey: MASTER_PROFILE_KEY,
    queryFn: fetchMasterProfile,
    refetchInterval: ORDER_REFRESH_MS,
    select: (profile) => profile.subscription,
  });
}

export function useSaveMasterProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: MasterProfileInput) =>
      (await api<{ profile: MasterProfile }>('/master/profile', { method: 'PUT', body: input })).profile,
    onSuccess: (profile) => {
      queryClient.setQueryData(MASTER_PROFILE_KEY, profile);
      return queryClient.invalidateQueries({ queryKey: AVAILABLE_KEY });
    },
  });
}

export function useSendApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: MasterApplicationInput) =>
      (await api<{ profile: MasterProfile }>('/master/application', { method: 'PUT', body: input })).profile,
    onSuccess: (profile) => {
      queryClient.setQueryData(MASTER_PROFILE_KEY, profile);
    },
  });
}

function availablePath(position: Position | null): string {
  if (!position) {
    return '/master/orders/available';
  }
  const query = new URLSearchParams({ lat: String(position.latitude), lon: String(position.longitude) });
  return `/master/orders/available?${query}`;
}

export function useAvailableOrders(position: Position | null, enabled = true) {
  return useQuery({
    queryKey: [...AVAILABLE_KEY, position?.latitude ?? null, position?.longitude ?? null],
    enabled,
    refetchInterval: ORDER_REFRESH_MS,
    placeholderData: keepPreviousData,
    retry: false,
    queryFn: async () => (await api<{ orders: AvailableOrder[] }>(availablePath(position))).orders,
  });
}

export function useTakeOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) =>
      (await api<{ order: MasterOrder }>(`/master/orders/${id}/take`, { method: 'POST' })).order,
    onSuccess: (order) => {
      queryClient.setQueryData([...ORDERS_KEY, order.id], order);
      void queryClient.invalidateQueries({ queryKey: AVAILABLE_KEY, refetchType: 'none' });
      return queryClient.invalidateQueries({ queryKey: ORDERS_KEY, exact: true });
    },
    onError: (error) => {
      if (isApiCode(error, 'ORDER_TAKEN')) {
        return queryClient.invalidateQueries({ queryKey: AVAILABLE_KEY });
      }
      if (isApiCode(error, 'MASTER_NOT_APPROVED')) {
        return queryClient.invalidateQueries({ queryKey: MASTER_PROFILE_KEY });
      }
      if (isApiCode(error, 'SUBSCRIPTION_REQUIRED')) {
        void queryClient.invalidateQueries({ queryKey: AVAILABLE_KEY });
        return queryClient.invalidateQueries({ queryKey: MASTER_PROFILE_KEY });
      }
    },
  });
}

export function useMasterOrders() {
  return useQuery({
    queryKey: ORDERS_KEY,
    queryFn: async () => (await api<{ orders: MasterOrderSummary[] }>('/master/orders')).orders,
  });
}

export function useMasterOrder(id: number) {
  return useQuery({
    queryKey: [...ORDERS_KEY, id],
    enabled: Number.isInteger(id) && id > 0,
    refetchInterval: ORDER_REFRESH_MS,
    retry: false,
    queryFn: async () => (await api<{ order: MasterOrder }>(`/master/orders/${id}`)).order,
  });
}

const STALE_CODES = ['ORDER_WRONG_STATUS', 'QUOTE_REQUIRED', 'QUOTE_NOT_ALLOWED'];

export function useMasterOrderAction(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (step: MasterAction) =>
      api<{ order: MasterOrder } | undefined>(`/master/orders/${id}/${step.action}`, {
        method: 'POST',
        body: 'body' in step ? step.body : undefined,
      }),
    onSuccess: (data, step) => {
      if (step.action === 'release' || !data) {
        void queryClient.invalidateQueries({ queryKey: AVAILABLE_KEY });
        void queryClient.invalidateQueries({ queryKey: ORDERS_KEY, exact: true });
        return;
      }
      queryClient.setQueryData([...ORDERS_KEY, id], data.order);
      return queryClient.invalidateQueries({ queryKey: ORDERS_KEY, exact: true });
    },
    onError: (error) => {
      if (STALE_CODES.some((code) => isApiCode(error, code))) {
        return queryClient.invalidateQueries({ queryKey: [...ORDERS_KEY, id] });
      }
    },
  });
}

export function useUploadWorkPhoto(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => apiUpload<{ photo: { id: number } }>(`/master/orders/${id}/photos`, file),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [...ORDERS_KEY, id] }),
  });
}

export function useMasterEarnings() {
  return useQuery({
    queryKey: ['master', 'earnings'],
    queryFn: () => api<Earnings>('/master/earnings'),
  });
}

export function useForgetMasterOrder() {
  const queryClient = useQueryClient();
  return (id: number) => queryClient.removeQueries({ queryKey: [...ORDERS_KEY, id], exact: true });
}
