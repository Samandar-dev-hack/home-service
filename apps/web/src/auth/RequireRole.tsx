import type { ReactNode } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { errorText } from '../api/errors';
import { Button } from '../components/Button';
import { FormError } from '../components/FormError';
import { useT } from '../i18n/LanguageProvider';
import { accountDeletedPending } from './farewell';
import { useMe } from './hooks';
import { homePathFor } from './home-path';
import { nextFor } from './next';
import type { Role } from './types';
import { welcomePending } from './welcome';

type Me = ReturnType<typeof useMe>;

function Loading() {
  const t = useT();
  return (
    <p role="status" className="m-0 p-5 font-sans text-base text-muted">
      {t.loading}
    </p>
  );
}

function SessionError({ me }: { me: Me }) {
  const t = useT();
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col gap-3 bg-ground px-5 py-8 font-sans text-ink">
      <FormError message={errorText(me.error, t)} />
      <Button variant="outline" onClick={() => me.refetch()}>
        {t.common.retry}
      </Button>
    </main>
  );
}

export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const me = useMe();
  if (me.isPending) {
    return <Loading />;
  }
  if (me.isError && !me.data) {
    return <SessionError me={me} />;
  }
  if (!me.data) {
    return <Navigate to={accountDeletedPending() ? '/' : '/kirish'} replace />;
  }
  if (me.data.role !== role) {
    return <Navigate to={homePathFor(me.data.role)} replace />;
  }
  return <>{children}</>;
}

export function RequireSession({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.isPending) {
    return <Loading />;
  }
  if (me.isError && !me.data) {
    return <SessionError me={me} />;
  }
  if (!me.data) {
    return <Navigate to="/kirish" replace />;
  }
  return <>{children}</>;
}

export function RedirectIfLoggedIn({ children }: { children: ReactNode }) {
  const me = useMe();
  const [params] = useSearchParams();
  if (me.isPending) {
    return <Loading />;
  }
  if (me.isError && !me.data) {
    return <SessionError me={me} />;
  }
  if (me.data) {
    const next = nextFor(me.data.role, params.get('next'));
    return <Navigate to={next ?? (welcomePending() ? '/salom' : homePathFor(me.data.role))} replace />;
  }
  return <>{children}</>;
}

export function HomeRedirect({ guest }: { guest: ReactNode }) {
  const me = useMe();
  if (me.isPending) {
    return <Loading />;
  }
  if (me.isError && !me.data) {
    return <SessionError me={me} />;
  }
  return me.data ? <Navigate to={homePathFor(me.data.role)} replace /> : <>{guest}</>;
}
