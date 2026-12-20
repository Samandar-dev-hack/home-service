import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { uz } from '../i18n/uz';
import type { CategorySlug, ServiceKey } from './categories';
import type { PriceKind } from './pricing';

export type CatalogService = {
  key: string;
  category: CategorySlug;
  priceKind: PriceKind;
  amount: number | null;
};

export type District = { id: number; slug: string };

export type DistrictSlug = keyof typeof uz.districts;

export function isServiceKey(key: string): key is ServiceKey {
  return Object.prototype.hasOwnProperty.call(uz.categories.services, key);
}

export function isDistrictSlug(slug: string): slug is DistrictSlug {
  return Object.prototype.hasOwnProperty.call(uz.districts, slug);
}

export function useCatalog() {
  return useQuery({
    queryKey: ['catalog'],
    staleTime: 30_000,
    queryFn: async () => (await api<{ services: CatalogService[] }>('/catalog')).services,
  });
}

export function useDistricts() {
  return useQuery({
    queryKey: ['districts'],
    staleTime: 60 * 60_000,
    queryFn: async () => (await api<{ districts: District[] }>('/districts')).districts,
  });
}
