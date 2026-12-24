import { useT } from '../i18n/LanguageProvider';
import { Logo } from './Logo';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

export function RouteError({ chrome = false }: { chrome?: boolean }) {
  const t = useT();
  const page = (
    <main className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col items-center justify-center gap-5 bg-ground px-5 text-center font-sans text-ink">
      <Logo size={48} />
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
        {t.routeError.title}
      </h1>
      <p className="m-0 text-base leading-snug text-muted">{t.routeError.text}</p>
      <div className="flex w-full flex-col gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="press box-border h-12 w-full rounded-[14px] border-0 bg-brand px-4 text-base font-semibold text-on-brand"
        >
          {t.routeError.reload}
        </button>
        <a
          href="/"
          className="box-border flex h-12 w-full items-center justify-center rounded-[14px] border border-line bg-surface px-4 text-base font-semibold text-ink no-underline"
        >
          {t.routeError.home}
        </a>
      </div>
    </main>
  );
  if (!chrome) {
    return page;
  }
  return (
    <>
      <div className="hidden lg:block">
        <SiteHeader />
      </div>
      {page}
      <div className="hidden lg:block">
        <SiteFooter />
      </div>
    </>
  );
}
