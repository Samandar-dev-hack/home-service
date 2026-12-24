import { Link } from 'react-router';
import { PageTitle } from '../components/PageTitle';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { useT } from '../i18n/LanguageProvider';

export default function NotFound() {
  const t = useT();
  return (
    <>
      <PageTitle>{t.notFound.title}</PageTitle>
      <div className="hidden lg:block">
        <SiteHeader />
      </div>
      <main className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col items-start gap-4 bg-ground px-5 py-8 font-sans text-ink lg:min-h-[calc(100vh-76px)] lg:max-w-[1200px] lg:px-10 lg:py-16">
        <h1 className="m-0 font-display text-[26px] font-bold leading-tight tracking-tight lg:text-[44px]">
          {t.notFound.title}
        </h1>
        <Link to="/" className="flex min-h-11 items-center text-base font-semibold text-brand-ink">
          {t.notFound.home}
        </Link>
      </main>
      <div className="hidden lg:block">
        <SiteFooter />
      </div>
    </>
  );
}
