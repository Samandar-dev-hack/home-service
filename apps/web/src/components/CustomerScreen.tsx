import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useInShell, usePanel } from '../panel/mode';
import { AppHeader } from './AppHeader';
import { Backdrop } from './Backdrop';
import { PageTitle } from './PageTitle';
import { MasterTabBar, TabBar } from './TabBar';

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
  const width = wide ? 'max-w-[960px] md:px-8' : panel ? 'max-w-[720px]' : 'max-w-[420px]';
  return (
    <>
      {title && <PageTitle>{title}</PageTitle>}
      <Backdrop />
      <main
        className={`page-enter relative z-[1] mx-auto flex min-h-screen w-full flex-col gap-5 px-5 pt-[max(20px,env(safe-area-inset-top))] font-sans text-ink ${width} ${
          bar ? 'pb-32' : 'pb-8'
        }`}
      >
        <AppHeader withLogout={headerLogout} />
        {children}
      </main>
      {bar}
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
  return useInShell()
    ? 'm-0 grid list-none gap-3 p-0 md:grid-cols-2 xl:grid-cols-3'
    : 'm-0 flex list-none flex-col gap-3 p-0';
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
