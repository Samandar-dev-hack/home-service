import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../api/client';
import { ME_KEY } from '../api/queryClient';
import { pause } from '../motion';
import { markAccountDeleted } from './farewell';
import type { SessionUser } from './types';

export function useMe() {
  return useQuery<SessionUser | null>({
    queryKey: ME_KEY,
    retry: false,
    queryFn: async () => {
      try {
        const { user } = await api<{ user: SessionUser }>('/auth/me');
        return user;
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.code === 'ACCOUNT_SUSPENDED')) {
          return null;
        }
        throw error;
      }
    },
  });
}

export type SessionOptions = {
  minMs?: number;
  beforeSession?: (user: SessionUser) => Promise<void>;
};

async function atLeast<T>(work: Promise<T>, ms: number): Promise<T> {
  const [result] = await Promise.all([work, pause(ms)]);
  return result;
}

export function useLogin({ minMs = 0, beforeSession }: SessionOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { phone: string; password: string }) =>
      atLeast(api<{ user: SessionUser }>('/auth/login', { method: 'POST', body: input }), minMs),
    onSuccess: async ({ user }) => {
      await beforeSession?.(user);
      queryClient.setQueryData(ME_KEY, user);
    },
  });
}

export type RegisterInput = {
  phone: string;
  password: string;
  fullName: string;
  role?: 'CUSTOMER' | 'MASTER';
};

export function useRegister({ minMs = 0, beforeSession }: SessionOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterInput) =>
      atLeast(api<{ user: SessionUser }>('/auth/register', { method: 'POST', body: input }), minMs),
    onSuccess: async ({ user }) => {
      await beforeSession?.(user);
      queryClient.setQueryData(ME_KEY, user);
    },
  });
}

export type PasswordChange = { currentPassword: string; newPassword: string };

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    gcTime: 0,
    onMutate: () => queryClient.cancelQueries({ queryKey: ME_KEY }),
    mutationFn: (input: PasswordChange) =>
      api<{ user: SessionUser }>('/auth/change-password', { method: 'POST', body: input }),
    onSuccess: ({ user }) => {
      queryClient.setQueryData(ME_KEY, user);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      queryClient.setQueryData(ME_KEY, null);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ME_KEY[0] });
    },
  });
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (password: string) =>
      api<void>('/auth/delete-account', { method: 'POST', body: { password } }),
    onSuccess: () => {
      markAccountDeleted();
      queryClient.setQueryData(ME_KEY, null);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ME_KEY[0] });
    },
  });
}

export function useResetPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: (input: { token: string; password: string }) =>
      api<{ user: SessionUser }>('/auth/reset-password', { method: 'POST', body: input }),
    onSuccess: ({ user }) => {
      queryClient.setQueryData(ME_KEY, user);
    },
  });
}
