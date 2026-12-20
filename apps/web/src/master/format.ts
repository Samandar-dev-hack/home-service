import type { LanguageCode } from '../i18n/languages';

export const ETA_CHOICES = [15, 30, 45, 60] as const;

export const MAX_MATERIALS = 100_000_000;

export function oneDecimal(value: number, language: LanguageCode): string {
  const rounded = Math.round(value * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return language === 'en' ? text : text.replace('.', ',');
}

export function formatKm(km: number, language: LanguageCode): string {
  return oneDecimal(km, language);
}

export function yandexMapLink(latitude: number, longitude: number): string {
  return `https://yandex.uz/maps/?pt=${longitude},${latitude}&z=17&l=map`;
}

export function yandexRouteLink(latitude: number, longitude: number): string {
  return `https://yandex.uz/maps/?rtext=~${latitude},${longitude}&rtt=auto`;
}

export function yandexTaxiLink(latitude: number, longitude: number): string {
  return `https://3.redirect.appmetrica.yandex.com/route?end-lat=${latitude}&end-lon=${longitude}&ref=homeservice&appmetrica_tracking_id=1178268795219780156`;
}

export function digitsOnly(text: string, maxDigits = 9): string {
  return text
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, maxDigits);
}
