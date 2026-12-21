import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type { CreateOrderInput, OrderDetail, OrderSummary, ReviewInput } from './types';

export const ORDER_REFRESH_MS = 20_000;

export function useOrders() {
  return useQuery({
    queryKey: ['orders'],
    queryFn: async () => (await api<{ orders: OrderSummary[] }>('/orders')).orders,
  });
}

export function useOrder(id: number) {
  return useQuery({
    queryKey: ['orders', id],
    enabled: Number.isInteger(id) && id > 0,
    refetchInterval: ORDER_REFRESH_MS,
    retry: false,
    queryFn: async () => (await api<{ order: OrderDetail }>(`/orders/${id}`)).order,
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateOrderInput) =>
      (await api<{ order: OrderDetail }>('/orders', { method: 'POST', body: input })).order,
    onSuccess: async (order, input) => {
      queryClient.removeQueries({ queryKey: ['orders', order.id] });
      await queryClient.invalidateQueries({ queryKey: ['orders'], exact: true });
      if (input.address?.save) {
        await queryClient.invalidateQueries({ queryKey: ['addresses'] });
      }
    },
  });
}

export function useCancelOrder(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (reason: string) =>
      (await api<{ order: OrderDetail }>(`/orders/${id}/cancel`, { method: 'POST', body: { reason } })).order,
    onSuccess: (order) => {
      queryClient.setQueryData(['orders', id], order);
      return queryClient.invalidateQueries({ queryKey: ['orders'], exact: true });
    },
  });
}

export function useConfirmOrder(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (paidAmount: number | undefined) =>
      (
        await api<{ order: OrderDetail }>(`/orders/${id}/confirm`, {
          method: 'POST',
          body: paidAmount === undefined ? undefined : { paidAmount },
        })
      ).order,
    onSuccess: (order) => {
      queryClient.setQueryData(['orders', id], order);
      return queryClient.invalidateQueries({ queryKey: ['orders'], exact: true });
    },
  });
}

export function useAnswerQuote(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (answer: 'approve' | 'decline') =>
      (await api<{ order: OrderDetail }>(`/orders/${id}/quote/${answer}`, { method: 'POST' })).order,
    onSuccess: (order) => {
      queryClient.setQueryData(['orders', id], order);
      return queryClient.invalidateQueries({ queryKey: ['orders'], exact: true });
    },
    onError: () => queryClient.invalidateQueries({ queryKey: ['orders', id] }),
  });
}

function useOrderStep<T>(id: number, path: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: T) =>
      (await api<{ order: OrderDetail }>(`/orders/${id}/${path}`, { method: 'POST', body })).order,
    onSuccess: (order) => {
      queryClient.setQueryData(['orders', id], order);
      return queryClient.invalidateQueries({ queryKey: ['orders'], exact: true });
    },
  });
}

export function useReviewOrder(id: number) {
  return useOrderStep<ReviewInput>(id, 'review');
}

export function useComplain(id: number) {
  return useOrderStep<{ text: string }>(id, 'complaint');
}

export function useCallWarranty(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (text: string) =>
      (await api<{ order: OrderDetail }>(`/orders/${id}/warranty`, { method: 'POST', body: { text } })).order,
    onSuccess: (order) => {
      queryClient.setQueryData(['orders', order.id], order);
      void queryClient.invalidateQueries({ queryKey: ['orders', id] });
      return queryClient.invalidateQueries({ queryKey: ['orders'], exact: true });
    },
  });
}

function fallbackKey(): string {
  const random = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  return `${Date.now().toString(36)}-${random()}-${random()}`;
}

export function newClientKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    return fallbackKey();
  }
  return fallbackKey();
}
