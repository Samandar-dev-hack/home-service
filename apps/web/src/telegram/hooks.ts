import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';

export type TelegramStatus = { enabled: boolean; botUsername: string | null; linked: boolean };

const TELEGRAM_KEY = ['telegram'];

export function useTelegram() {
  return useQuery({
    queryKey: TELEGRAM_KEY,
    retry: false,
    queryFn: () => api<TelegramStatus>('/telegram'),
  });
}

export function useLinkTelegram() {
  return useMutation({
    mutationFn: async () => (await api<{ url: string }>('/telegram/link', { method: 'POST' })).url,
  });
}

export function useUnlinkTelegram() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/telegram/link', { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.setQueryData<TelegramStatus>(TELEGRAM_KEY, (status) =>
        status ? { ...status, linked: false } : status,
      );
      return queryClient.invalidateQueries({ queryKey: TELEGRAM_KEY });
    },
  });
}
