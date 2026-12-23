import type { Role } from '../auth/types';
import { masterLinks } from '../components/TabBar';
import type { Dictionary } from '../i18n';

export type SiteLink = { to: string; label: string };

export function siteNavItems(role: Role | undefined, t: Dictionary): SiteLink[] {
  if (role === 'CUSTOMER') {
    return [
      { to: '/mijoz', label: t.nav.home },
      { to: '/mijoz/buyurtmalar', label: t.nav.orders },
      { to: '/mijoz/profil', label: t.nav.profile },
      { to: '/yordam', label: t.help.title },
    ];
  }
  if (role === 'MASTER') {
    return masterLinks(t);
  }
  if (role === 'ADMIN') {
    return [
      { to: '/admin', label: t.admin.back },
      { to: '/admin/buyurtmalar', label: t.admin.ordersLink },
      { to: '/admin/shikoyatlar', label: t.care.complaintsLink },
      { to: '/admin/hisob-kitob', label: t.care.paymentsLink },
      { to: '/admin/xizmatlar', label: t.admin.servicesLink },
      { to: '/admin/foydalanuvchilar', label: t.admin.usersLink },
    ];
  }
  return [
    { to: '/biz-haqimizda', label: t.site.nav.about },
    { to: '/qanday-ishlaydi', label: t.site.nav.how },
    { to: '/buyurtma-berish', label: t.site.nav.order },
    { to: '/ustalar-uchun', label: t.site.nav.masters },
    { to: '/kafolat', label: t.site.nav.warranty },
  ];
}

export function siteCallLink(role: Role | undefined): string | null {
  if (role === undefined) {
    return '/royxatdan-otish';
  }
  return role === 'CUSTOMER' ? '/mijoz' : null;
}
