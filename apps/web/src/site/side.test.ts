import { describe, expect, it } from 'vitest';
import { uz } from '../i18n/uz';
import { workItems } from './side';

const paths = (role: Parameters<typeof workItems>[0], pathname = '/') =>
  workItems(role, uz, pathname).map((item) => item.to);

const active = (role: Parameters<typeof workItems>[0], pathname: string) =>
  workItems(role, uz, pathname)
    .filter((item) => item.active)
    .map((item) => item.to);

describe('work side menu', () => {
  it('shows an admin the admin sections without the home link', () => {
    expect(paths('ADMIN')).toEqual([
      '/admin/buyurtmalar',
      '/admin/ustalar',
      '/admin/shikoyatlar',
      '/admin/hisob-kitob',
      '/admin/xizmatlar',
      '/admin/foydalanuvchilar',
    ]);
    expect(workItems('ADMIN', uz, '/admin').map((item) => item.label)).toEqual([
      uz.admin.ordersLink,
      uz.admin.mastersLink,
      uz.care.complaintsLink,
      uz.care.paymentsLink,
      uz.admin.servicesLink,
      uz.admin.usersLink,
    ]);
  });

  it('marks the current admin section', () => {
    expect(active('ADMIN', '/admin/buyurtmalar/5')).toEqual(['/admin/buyurtmalar']);
    expect(active('ADMIN', '/admin/ustalar/7')).toEqual(['/admin/ustalar']);
    expect(active('ADMIN', '/admin/ustalar/yangi')).toEqual(['/admin/ustalar']);
    expect(active('ADMIN', '/admin')).toEqual([]);
  });

  it('shows a master the master pages', () => {
    expect(paths('MASTER')).toEqual(['/usta', '/usta/buyurtmalar', '/usta/daromad', '/usta/profil']);
    expect(active('MASTER', '/usta/daromad')).toEqual(['/usta/daromad']);
    expect(active('MASTER', '/usta')).toEqual(['/usta']);
  });

  it('has nothing for customers and guests', () => {
    expect(paths('CUSTOMER')).toEqual([]);
    expect(paths(undefined)).toEqual([]);
  });
});
