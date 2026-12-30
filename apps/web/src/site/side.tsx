import type { Role } from '../auth/types';
import { BoltIcon, ListIcon, PeopleIcon, PersonIcon, WalletIcon, WarningIcon } from '../components/icons';
import type { SideMenuItem } from '../components/SideMenu';
import { masterIcons, masterKeys, masterLabels, masterPaths, masterTab } from '../components/TabBar';
import type { Dictionary } from '../i18n';

export function workItems(
  role: Role | undefined,
  t: Dictionary,
  pathname: string,
  payments = true,
): SideMenuItem[] {
  if (role === 'ADMIN') {
    const sections = [
      { key: 'orders', to: '/admin/buyurtmalar', label: t.admin.ordersLink, icon: <ListIcon size={22} /> },
      { key: 'masters', to: '/admin/ustalar', label: t.admin.mastersLink, icon: <PeopleIcon size={22} /> },
      {
        key: 'complaints',
        to: '/admin/shikoyatlar',
        label: t.care.complaintsLink,
        icon: <WarningIcon size={22} />,
      },
      {
        key: 'payments',
        to: '/admin/hisob-kitob',
        label: t.care.paymentsLink,
        icon: <WalletIcon size={22} />,
      },
      { key: 'services', to: '/admin/xizmatlar', label: t.admin.servicesLink, icon: <BoltIcon size={22} /> },
      {
        key: 'users',
        to: '/admin/foydalanuvchilar',
        label: t.admin.usersLink,
        icon: <PersonIcon size={22} />,
      },
    ];
    return sections
      .filter((section) => payments || section.key !== 'payments')
      .map((section) => ({
      ...section,
      short: section.label,
      active: pathname === section.to || pathname.startsWith(`${section.to}/`),
    }));
  }
  if (role === 'MASTER') {
    const labels = masterLabels(t);
    const current = masterTab(pathname);
    return masterKeys.map((key) => ({
      key,
      to: masterPaths[key],
      label: labels[key],
      short: labels[key],
      icon: masterIcons[key],
      active: key === current,
    }));
  }
  return [];
}
