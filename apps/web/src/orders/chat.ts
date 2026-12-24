import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';

export const CHAT_REFRESH_MS = 10_000;
export const MESSAGE_MAX = 1000;

export type ChatRole = 'customer' | 'master' | 'admin';

export type ChatMessage = {
  id: number;
  from: 'customer' | 'master';
  mine: boolean;
  text: string;
  createdAt: string;
};

export type OrderChat = { messages: ChatMessage[]; open: boolean };

const BASE: Record<ChatRole, string> = {
  customer: '/orders',
  master: '/master/orders',
  admin: '/admin/orders',
};

function chatKey(role: ChatRole, orderId: number) {
  return ['chat', role, orderId] as const;
}

export function useOrderChat(role: ChatRole, orderId: number) {
  return useQuery({
    queryKey: chatKey(role, orderId),
    retry: false,
    refetchInterval: (query) => (query.state.data?.open ? CHAT_REFRESH_MS : false),
    queryFn: () => api<OrderChat>(`${BASE[role]}/${orderId}/messages`),
  });
}

export function useSendMessage(role: ChatRole, orderId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (text: string) =>
      api<OrderChat>(`${BASE[role]}/${orderId}/messages`, { method: 'POST', body: { text } }),
    onSuccess: (chat) => queryClient.setQueryData(chatKey(role, orderId), chat),
    onError: () => queryClient.invalidateQueries({ queryKey: chatKey(role, orderId) }),
  });
}
