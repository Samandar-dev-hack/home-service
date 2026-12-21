import type { ReactNode } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { errorText } from '../api/errors';
import { Button } from '../components/Button';
import { FormError } from '../components/FormError';
import { useT } from '../i18n/LanguageProvider';
import { useHomePath, usePanel } from '../panel/mode';
import { accountDeletedPending } from './farewell';
import { useMe } from './hooks';
import { PASSWORD_PATH } from './home-path';
import { nextFor } from './next';
import type { Role, SessionUser } from './types';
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

function Gate({
  anonymous,
  forced = true,
  children,
}: {
  anonymous: ReactNode;
  forced?: boolean;
  children: (user: SessionUser) => ReactNode;
}) {
  const me = useMe();
  if (me.isPending) {
    return <Loading />;
  }
  if (me.isError && !me.data) {
    return <SessionError me={me} />;
  }
  if (!me.data) {
    return <>{anonymous}</>;
  }
  if (forced && me.data.mustChangePassword) {
    return <Navigate to={PASSWORD_PATH} replace />;
  }
  return <>{children(me.data)}</>;
}

function Leave() {
  const panel = usePanel();
  return <Navigate to={!panel && accountDeletedPending() ? '/' : '/kirish'} replace />;
}

export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const home = useHomePath();
  return (
    <Gate anonymous={<Leave />}>
      {(user) => (user.role === role ? children : <Navigate to={home(user.role)} replace />)}
    </Gate>
  );
}

export function RequireSession({ children, forced = true }: { children: ReactNode; forced?: boolean }) {
  return (
    <Gate forced={forced} anonymous={<Navigate to="/kirish" replace />}>
      {() => children}
    </Gate>
  );
}

export function RedirectIfLoggedIn({ children }: { children: ReactNode }) {
  const panel = usePanel();
  const home = useHomePath();
  const [params] = useSearchParams();
  return (
    <Gate anonymous={children}>
      {(user) => {
        const next = panel ? null : nextFor(user.role, params.get('next'));
        return <Navigate to={next ?? (!panel && welcomePending() ? '/salom' : home(user.role))} replace />;
      }}
    </Gate>
  );
}

export function HomeRedirect({ guest }: { guest: ReactNode }) {
  const home = useHomePath();
  return <Gate anonymous={guest}>{(user) => <Navigate to={home(user.role)} replace />}</Gate>;
}
