import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { Loading } from '../components/QueryState';
import { appUrl } from './host';

export function AdminToApp() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.location.replace(appUrl(`${pathname}${search}`));
  }, [pathname, search]);
  return (
    <main className="mx-auto w-full max-w-[420px] px-5 pt-[max(20px,env(safe-area-inset-top))] font-sans">
      <Loading />
    </main>
  );
}
