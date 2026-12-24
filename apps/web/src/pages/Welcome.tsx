import { useEffect, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { homePathFor } from '../auth/home-path';
import { useMe } from '../auth/hooks';
import { clearWelcome } from '../auth/welcome';
import { categories } from '../catalog/categories';
import { Backdrop } from '../components/Backdrop';
import { CategoryIcon } from '../components/CategoryIcon';
import { Confetti } from '../components/Confetti';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { Logo } from '../components/Logo';
import { PageTitle } from '../components/PageTitle';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { ThemeToggle } from '../components/ThemeToggle';
import { useT } from '../i18n/LanguageProvider';

function initialsOf(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

function Greeting({ text, name }: { text: string; name: string }) {
  const at = name ? text.indexOf(name) : -1;
  if (at < 0) {
    return <>{text}</>;
  }
  return (
    <>
      {text.slice(0, at)}
      <span className="text-brand-ink">{name}</span>
      {text.slice(at + name.length)}
    </>
  );
}

export default function Welcome() {
  const t = useT();
  const me = useMe();
  useEffect(clearWelcome, []);
  const user = me.data;
  if (!user) {
    return null;
  }
  const firstName = user.fullName.trim().split(/\s+/)[0] ?? '';
  const isCustomer = user.role === 'CUSTOMER';
  return (
    <>
      <PageTitle>{t.welcome.hello(firstName)}</PageTitle>
      <Backdrop withSpheres />
      <div className="hidden lg:block">
        <SiteHeader />
      </div>
      <main className="page-enter relative z-[1] mx-auto flex min-h-screen w-full max-w-[420px] flex-col gap-5 px-5 pt-[max(24px,env(safe-area-inset-top))] pb-6 font-sans text-ink lg:min-h-[calc(100vh-76px)] lg:max-w-[520px] lg:py-16">
        <div className="flex h-11 items-center justify-between gap-3 lg:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <Logo />
            <span className="truncate font-display text-[19px] font-bold tracking-tight">
              {t.common.appName}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-1 flex-col justify-center pb-16">
          <section className="glass rise relative box-border flex flex-col items-center gap-5 rounded-[28px] px-5 pt-8 pb-6 text-center">
            <Confetti />
            <div className="pop relative">
              <span className="flex size-20 items-center justify-center rounded-full bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_85%,white)] to-[color-mix(in_srgb,var(--color-brand)_60%,black)] font-display text-[28px] font-bold text-white shadow-[0_14px_30px_-10px_color-mix(in_srgb,var(--color-brand)_70%,transparent)]">
                {initialsOf(user.fullName)}
              </span>
              <span className="absolute -right-1 -bottom-1 flex size-8 items-center justify-center rounded-full bg-ok text-on-ok ring-4 ring-surface">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              <h1 className="m-0 font-display text-[30px] leading-tight font-bold tracking-tight">
                <Greeting text={t.welcome.hello(firstName)} name={firstName} />
              </h1>
              <p className="m-0 text-base leading-snug text-muted">
                {isCustomer ? t.customer.title : t.welcome.staff}
              </p>
            </div>
            {isCustomer ? (
              <div className="flex w-full flex-col gap-3">
                <nav className="grid w-full grid-cols-3 gap-3">
                  {categories.map((category, index) => (
                    <Link
                      key={category.slug}
                      to={`/mijoz/xizmat/${category.slug}`}
                      style={{ '--i': index + 2 } as CSSProperties}
                      className={`press rise box-border flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-[20px] p-3 font-display text-base font-semibold no-underline ${
                        category.slug === 'elektr'
                          ? 'bg-brand text-on-brand shadow-[0_14px_28px_-14px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]'
                          : 'glass text-ink'
                      }`}
                    >
                      <span
                        className={`flex size-10 items-center justify-center rounded-[12px] ${
                          category.slug === 'elektr'
                            ? 'bg-accent text-on-accent'
                            : 'bg-brand-tint text-brand-ink'
                        }`}
                      >
                        <CategoryIcon slug={category.slug} size={22} />
                      </span>
                      {t.categories.titles[category.titleKey]}
                    </Link>
                  ))}
                </nav>
                <Link
                  to="/mijoz"
                  className="flex min-h-11 items-center justify-center text-base font-semibold text-brand-ink"
                >
                  {t.welcome.home}
                </Link>
              </div>
            ) : (
              <Link
                to={homePathFor(user.role)}
                className="press box-border flex h-12 w-full items-center justify-center rounded-[14px] bg-accent px-5 text-base font-semibold text-on-accent no-underline"
              >
                {t.welcome.continue}
              </Link>
            )}
          </section>
        </div>
      </main>
      <div className="hidden lg:block">
        <SiteFooter />
      </div>
    </>
  );
}
