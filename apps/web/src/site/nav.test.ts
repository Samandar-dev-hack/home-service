import { describe, expect, it } from 'vitest';
import { uz } from '../i18n/uz';
import { siteCallLink, siteNavItems } from './nav';

const paths = (role: Parameters<typeof siteNavItems>[0]) => siteNavItems(role, uz).map((item) => item.to);

describe('site menu', () => {
  it('shows the information pages to a guest', () => {
    expect(paths(undefined)).toEqual([
      '/biz-haqimizda',
      '/qanday-ishlaydi',
      '/buyurtma-berish',
      '/ustalar-uchun',
      '/kafolat',
    ]);
    expect(siteNavItems(undefined, uz).map((item) => item.label)).toEqual([
      uz.site.nav.about,
      uz.site.nav.how,
      uz.site.nav.order,
      uz.site.nav.masters,
      uz.site.nav.warranty,
    ]);
  });

  it('shows a customer their own pages', () => {
    expect(siteNavItems('CUSTOMER', uz)).toEqual([
      { to: '/mijoz', label: uz.nav.home },
      { to: '/mijoz/buyurtmalar', label: uz.nav.orders },
      { to: '/mijoz/profil', label: uz.nav.profile },
      { to: '/yordam', label: uz.help.title },
    ]);
  });

  it('leaves masters and admins to the side menu', () => {
    expect(siteNavItems('MASTER', uz)).toEqual([]);
    expect(siteNavItems('ADMIN', uz)).toEqual([]);
  });

  it('offers the call button only to guests and customers', () => {
    expect(siteCallLink(undefined)).toBe('/royxatdan-otish');
    expect(siteCallLink('CUSTOMER')).toBe('/mijoz');
    expect(siteCallLink('MASTER')).toBeNull();
    expect(siteCallLink('ADMIN')).toBeNull();
  });
});
