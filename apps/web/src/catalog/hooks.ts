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

export type PublicSettings = { subscriptionEnabled: boolean; telegramBot?: string | null };

export function useSettings(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['settings'],
    staleTime: 10 * 60_000,
    queryFn: () => api<PublicSettings>('/settings'),
  });
}

export function useSubscriptionEnabled(enabled = true): boolean {
  return useSettings(enabled).data?.subscriptionEnabled !== false;
}

export type RegionPlace = { slug: string; name: string };
export type Region = { slug: string; name: string; districts: RegionPlace[] };

export function useRegions() {
  return useQuery({
    queryKey: ['regions'],
    staleTime: 24 * 60 * 60_000,
    queryFn: async () => (await api<{ regions: Region[] }>('/regions')).regions,
  });
}

export function regionName(slug: string, regions: Region[] | undefined, names: Record<string, string>): string {
  return names[slug] ?? regions?.find((region) => region.slug === slug)?.name ?? slug;
}

export function homePlace(
  region: string | null,
  district: string | null,
  regions: Region[] | undefined,
  names: Record<string, string>,
): string {
  if (!region) {
    return '';
  }
  const place = regions?.find((item) => item.slug === region)?.districts.find((item) => item.slug === district);
  return [regionName(region, regions, names), place?.name ?? district ?? ''].filter(Boolean).join(', ');
}

export function useDistricts() {
  return useQuery({
    queryKey: ['districts'],
    staleTime: 60 * 60_000,
    queryFn: async () => (await api<{ districts: District[] }>('/districts')).districts,
  });
}
