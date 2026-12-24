import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { OVERVIEW_KEY, PAYMENTS_KEY, type AdminMaster, type AdminMasterDetail } from '../admin/hooks';
import { api, ApiError } from '../api/client';
import type { MasterStatus } from '../auth/types';
import type { CategorySlug } from '../catalog/categories';

export type Checks = { passport: boolean; skill: boolean; contract: boolean };

export type MasterFilter = 'ALL' | MasterStatus;

export type NewMaster = {
  fullName: string;
  phone: string;
  categories: CategorySlug[];
  districtIds: number[];
  about?: string;
  checks: Checks;
};

export type MasterEdit = { fullName: string; categories: CategorySlug[] };

export type MasterStep =
  | { action: 'approve'; checks: Checks }
  | { action: 'reject' }
  | { action: 'suspend'; reason: string }
  | { action: 'resume' };

export const masterStatuses: MasterStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'];

export const noChecks: Checks = { passport: false, skill: false, contract: false };

export const checkKeys = ['passport', 'skill', 'contract'] as const;

export function allChecked(checks: Checks): boolean {
  return checkKeys.every((key) => checks[key]);
}

const MASTERS_KEY = ['admin-masters'];
const STALE_CODES = ['MASTER_SUSPENDED', 'MASTER_NOT_ACTIVE', 'MASTER_NOT_SUSPENDED', 'NOT_FOUND'];

const detailKey = (id: number) => [...MASTERS_KEY, 'detail', id];

function listPath(status: MasterFilter, q: string): string {
  const params = new URLSearchParams();
  if (status !== 'ALL') {
    params.set('status', status);
  }
  if (q) {
    params.set('q', q);
  }
  const query = params.toString();
  return query ? `/admin/masters?${query}` : '/admin/masters';
}

export function masterDocumentUrl(userId: number, documentId: number): string {
  return `/api/admin/masters/${userId}/documents/${documentId}`;
}

export function useMasters(status: MasterFilter, q: string) {
  return useQuery({
    queryKey: [...MASTERS_KEY, 'list', status, q],
    placeholderData: keepPreviousData,
    queryFn: async () => (await api<{ masters: AdminMaster[] }>(listPath(status, q))).masters,
  });
}

export function useMaster(id: number) {
  return useQuery({
    queryKey: detailKey(id),
    enabled: Number.isInteger(id) && id > 0,
    retry: false,
    queryFn: async () => (await api<{ master: AdminMasterDetail }>(`/admin/masters/${id}`)).master,
  });
}

function useRemember() {
  const queryClient = useQueryClient();
  return (master: AdminMaster) => {
    queryClient.setQueryData<AdminMasterDetail>(detailKey(master.userId), (old) => ({
      ...master,
      payments: old?.payments,
    }));
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: MASTERS_KEY }),
      queryClient.invalidateQueries({ queryKey: OVERVIEW_KEY }),
    ]);
  };
}

export function useCreateMaster() {
  const remember = useRemember();
  return useMutation({
    gcTime: 0,
    mutationFn: (input: NewMaster) =>
      api<{ master: AdminMaster; password: string }>('/admin/masters', { method: 'POST', body: input }),
    onSuccess: ({ master }) => {
      void remember(master);
    },
  });
}

export function useUpdateMaster(id: number) {
  const remember = useRemember();
  return useMutation({
    mutationFn: async (input: MasterEdit) =>
      (await api<{ master: AdminMaster }>(`/admin/masters/${id}`, { method: 'PATCH', body: input })).master,
    onSuccess: (master) => {
      void remember(master);
    },
  });
}

function stepBody(step: MasterStep): unknown {
  if (step.action === 'approve') {
    return { checks: step.checks };
  }
  return step.action === 'suspend' ? { reason: step.reason } : undefined;
}

export function useMasterStep(id: number) {
  const queryClient = useQueryClient();
  const remember = useRemember();
  return useMutation({
    mutationFn: async (step: MasterStep) =>
      (
        await api<{ master: AdminMaster }>(`/admin/masters/${id}/${step.action}`, {
          method: 'POST',
          body: stepBody(step),
        })
      ).master,
    onSuccess: (master) => {
      void remember(master);
    },
    onError: (error) => {
      if (error instanceof ApiError && STALE_CODES.includes(error.code)) {
        void queryClient.invalidateQueries({ queryKey: MASTERS_KEY });
      }
    },
  });
}

export const SUBSCRIPTION_AMOUNT_MAX = 10_000_000;

export function useAddSubscription(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (amount: number) =>
      (
        await api<{ master: AdminMasterDetail }>(`/admin/masters/${id}/subscription`, {
          method: 'POST',
          body: { amount },
        })
      ).master,
    onSuccess: (master) => {
      queryClient.setQueryData(detailKey(master.userId), master);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [...MASTERS_KEY, 'list'] }),
        queryClient.invalidateQueries({ queryKey: OVERVIEW_KEY }),
        queryClient.invalidateQueries({ queryKey: PAYMENTS_KEY }),
      ]);
    },
  });
}
