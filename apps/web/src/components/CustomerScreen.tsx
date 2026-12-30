import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { homePathFor } from '../auth/home-path';
import { useMe } from '../auth/hooks';
import { useT } from '../i18n/LanguageProvider';
import { useInShell, usePanel } from '../panel/mode';
import { AppHeader } from './AppHeader';
import { Backdrop } from './Backdrop';
import { PageTitle } from './PageTitle';
import { SideMenu } from './SideMenu';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import { MasterTabBar, TabBar } from './TabBar';
import { useSubscriptionEnabled } from '../catalog/hooks';
import { workItems } from '../site/side';

export function Screen({
  children,
  title,
  bar,
  headerLogout = true,
  wide = false,
}: {
  children: ReactNode;
  title?: string;
  bar?: ReactNode;
  headerLogout?: boolean;
  wide?: boolean;
}) {
  const panel = usePanel();
  const inShell = useInShell();
  const t = useT();
  const me = useMe();
  const paid = useSubscriptionEnabled(me.data?.role === 'ADMIN');
  const { pathname } = useLocation();
  if (inShell) {
    return (
      <>
        {title && <PageTitle>{title}</PageTitle>}
        <div className={`page-enter mx-auto flex w-full flex-col gap-5 ${wide ? '' : 'max-w-[720px]'}`}>
          {children}
        </div>
      </>
    );
  }
  const site = !panel;
  const role = me.data?.role;
  const work = site && (role === 'ADMIN' || role === 'MASTER') ? role : null;
  const width = panel
    ? wide
      ? 'max-w-[960px] md:px-8'
      : 'max-w-[720px]'
    : wide
      ? 'max-w-[960px] md:px-8 lg:max-w-[1200px] lg:px-10'
      : 'max-w-[420px] lg:max-w-[1200px] lg:px-10';
  const desktop = work ? 'lg:pt-8 lg:pb-12' : site ? 'lg:min-h-[calc(100vh-76px)] lg:pt-10 lg:pb-16' : '';
  const content = (
    <main
      className={`page-enter relative z-[1] mx-auto flex min-h-screen w-full flex-col gap-5 px-5 pt-[max(20px,env(safe-area-inset-top))] font-sans text-ink ${width} ${
        bar ? 'pb-32' : 'pb-8'
      } ${desktop}`}
    >
      {site ? (
        <div className="lg:hidden">
          <AppHeader withLogout={headerLogout} />
        </div>
      ) : (
        <AppHeader withLogout={headerLogout} />
      )}
      {children}
    </main>
  );
  return (
    <>
      {title && <PageTitle>{title}</PageTitle>}
      <Backdrop />
      {work ? (
        <div className="hidden lg:block">
          <SideMenu
            items={workItems(work, t, pathname, paid)}
            label={work === 'ADMIN' ? t.panel.nav.label : t.master.nav.label}
            subtitle={t.panel.roles[work]}
            home={homePathFor(work)}
            withLogout={headerLogout}
          />
        </div>
      ) : (
        site && (
          <div className="hidden lg:block">
            <SiteHeader withLogout={headerLogout} />
          </div>
        )
      )}
      <div className={work ? 'lg:pl-[272px]' : undefined}>{content}</div>
      {bar && (site ? <div className="lg:hidden">{bar}</div> : bar)}
      {site && !work && (
        <div className="hidden lg:block">
          <SiteFooter />
        </div>
      )}
    </>
  );
}

export function CustomerScreen({
  children,
  title,
  tabs = true,
  headerLogout = true,
}: {
  children: ReactNode;
  title?: string;
  tabs?: boolean;
  headerLogout?: boolean;
}) {
  return (
    <Screen title={title} bar={tabs ? <TabBar /> : undefined} headerLogout={headerLogout}>
      {children}
    </Screen>
  );
}

export function MasterScreen({
  children,
  title,
  headerLogout = true,
  list = false,
}: {
  children: ReactNode;
  title?: string;
  headerLogout?: boolean;
  list?: boolean;
}) {
  const inShell = useInShell();
  return (
    <Screen title={title} bar={<MasterTabBar />} headerLogout={headerLogout} wide={inShell && list}>
      {children}
    </Screen>
  );
}

export function useCardList(): string {
  const inShell = useInShell();
  const panel = usePanel();
  if (inShell) {
    return 'm-0 grid list-none gap-3 p-0 md:grid-cols-2 xl:grid-cols-3';
  }
  return panel
    ? 'm-0 flex list-none flex-col gap-3 p-0'
    : 'm-0 flex list-none flex-col gap-3 p-0 lg:grid lg:grid-cols-2';
}

export function AdminScreen({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <Screen title={title} wide>
      {children}
    </Screen>
  );
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="-ml-1 flex min-h-11 items-center gap-1 self-start pr-2 text-base font-semibold text-brand-ink no-underline"
    >
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m15 6-6 6 6 6" />
      </svg>
      {children}
    </Link>
  );
}
