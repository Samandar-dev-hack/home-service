import { Navigate } from 'react-router';
import { errorText } from '../api/errors';
import { useLogout, useMe } from '../auth/hooks';
import { Backdrop } from '../components/Backdrop';
import { Button } from '../components/Button';
import { FormError } from '../components/FormError';
import { ExternalIcon } from '../components/icons';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { Logo } from '../components/Logo';
import { PageTitle } from '../components/PageTitle';
import { ThemeToggle } from '../components/ThemeToggle';
import { useT } from '../i18n/LanguageProvider';
import { appUrl } from './host';
import { useHomePath } from './mode';

function CustomerNotice() {
  const t = useT();
  const logout = useLogout();
  return (
    <>
      <PageTitle>{t.panel.customer.title}</PageTitle>
      <Backdrop withDots />
      <main className="relative z-[1] mx-auto box-border flex min-h-screen w-full max-w-[520px] flex-col gap-5 px-5 pt-[max(20px,env(safe-area-inset-top))] pb-8 font-sans text-ink">
        <div className="relative flex h-11 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Logo />
            <span className="truncate font-display text-[19px] font-bold tracking-tight">
              {t.panel.title}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-1 flex-col justify-center pb-10">
          <section className="glass rise box-border flex flex-col gap-5 rounded-[26px] p-6">
            <div className="flex flex-col gap-2">
              <h1 className="m-0 font-display text-[28px] leading-tight font-bold tracking-tight">
                {t.panel.customer.title}
              </h1>
              <p className="m-0 text-lg leading-snug text-muted">{t.panel.customer.text}</p>
            </div>
            <a
              href={appUrl('/')}
              className="press sheen relative box-border flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-[14px] bg-accent px-5 text-base font-semibold text-on-accent no-underline shadow-[0_10px_24px_-12px_rgb(199_154_0/0.8)]"
            >
              {t.panel.customer.open}
              <ExternalIcon size={18} />
            </a>
            <FormError message={logout.error ? errorText(logout.error, t) : undefined} />
            <Button variant="outline" onClick={() => logout.mutate()} disabled={logout.isPending}>
              {t.header.logout}
            </Button>
          </section>
        </div>
      </main>
    </>
  );
}

export function PanelHome() {
  const me = useMe();
  const home = useHomePath();
  if (!me.data) {
    return null;
  }
  if (me.data.role !== 'CUSTOMER') {
    return <Navigate to={home(me.data.role)} replace />;
  }
  return <CustomerNotice />;
}
