import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import type { Dictionary } from '../i18n';
import { useT } from '../i18n/LanguageProvider';

type Tab = {
  to: string;
  key: 'home' | 'orders' | 'profile';
  icon: ReactNode;
};

type TabItem = { to: string; label: string; icon: ReactNode; active: boolean };

const iconProps = {
  viewBox: '0 0 24 24',
  width: 24,
  height: 24,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

const tabs: Tab[] = [
  {
    to: '/mijoz',
    key: 'home',
    icon: (
      <svg {...iconProps}>
        <path d="M4 11 12 4l8 7" />
        <path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9" />
      </svg>
    ),
  },
  {
    to: '/mijoz/buyurtmalar',
    key: 'orders',
    icon: (
      <svg {...iconProps}>
        <rect x="5" y="4" width="14" height="17" rx="2.5" />
        <path d="M9 9h6M9 13h6M9 17h3" />
      </svg>
    ),
  },
  {
    to: '/mijoz/profil',
    key: 'profile',
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="8.5" r="3.5" />
        <path d="M5 20c1.2-3.6 3.8-5.5 7-5.5s5.8 1.9 7 5.5" />
      </svg>
    ),
  },
];

function activeTab(pathname: string): Tab['key'] {
  if (pathname.startsWith('/mijoz/buyurtmalar')) {
    return 'orders';
  }
  if (pathname.startsWith('/mijoz/profil')) {
    return 'profile';
  }
  return 'home';
}

type MasterKey = Tab['key'] | 'earnings';

function masterTab(pathname: string): MasterKey {
  if (pathname.startsWith('/usta/buyurtmalar')) {
    return 'orders';
  }
  if (pathname.startsWith('/usta/daromad')) {
    return 'earnings';
  }
  if (pathname.startsWith('/usta/profil')) {
    return 'profile';
  }
  return 'home';
}

function TabNav({ label, items }: { label: string; items: TabItem[] }) {
  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(12px,env(safe-area-inset-bottom))] font-sans"
    >
      <ul className="glass m-0 mx-auto box-border flex max-w-[420px] list-none gap-1 rounded-[24px] p-1.5">
        {items.map((item) => (
          <li key={item.to} className="flex-1">
            <Link
              to={item.to}
              aria-current={item.active ? 'page' : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 text-center text-xs leading-tight font-semibold no-underline transition-colors duration-300 ${
                item.active
                  ? 'bg-brand text-on-brand shadow-[0_10px_22px_-12px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]'
                  : 'text-muted'
              }`}
            >
              {item.icon}
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function TabBar() {
  const t = useT();
  const { pathname } = useLocation();
  const current = activeTab(pathname);
  return (
    <TabNav
      label={t.nav.label}
      items={tabs.map((tab) => ({
        to: tab.to,
        label: t.nav[tab.key],
        icon: tab.icon,
        active: tab.key === current,
      }))}
    />
  );
}

const masterPaths: Record<MasterKey, string> = {
  home: '/usta',
  orders: '/usta/buyurtmalar',
  earnings: '/usta/daromad',
  profile: '/usta/profil',
};

const iconOf = (key: Tab['key']) => tabs.find((tab) => tab.key === key)?.icon;

const masterIcons: Record<MasterKey, ReactNode> = {
  home: iconOf('home'),
  orders: iconOf('orders'),
  earnings: (
    <svg {...iconProps}>
      <rect x="3.5" y="6" width="17" height="13" rx="2.5" />
      <path d="M16 12.5h1.5M3.5 9.5h17" />
    </svg>
  ),
  profile: iconOf('profile'),
};

const masterKeys: MasterKey[] = ['home', 'orders', 'earnings', 'profile'];

function masterLabels(t: Dictionary): Record<MasterKey, string> {
  return {
    home: t.master.nav.available,
    orders: t.master.nav.orders,
    earnings: t.earnings.nav,
    profile: t.master.nav.profile,
  };
}

export function masterLinks(t: Dictionary): { to: string; label: string }[] {
  const labels = masterLabels(t);
  return masterKeys.map((key) => ({ to: masterPaths[key], label: labels[key] }));
}

export function MasterTabBar() {
  const t = useT();
  const { pathname } = useLocation();
  const current = masterTab(pathname);
  const labels = masterLabels(t);
  return (
    <TabNav
      label={t.master.nav.label}
      items={masterKeys.map((key) => ({
        to: masterPaths[key],
        label: labels[key],
        icon: masterIcons[key],
        active: key === current,
      }))}
    />
  );
}
