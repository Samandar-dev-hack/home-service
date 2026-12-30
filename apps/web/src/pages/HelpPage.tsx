import { useId } from 'react';
import { useSubscriptionEnabled } from '../catalog/hooks';
import { BackLink, Screen } from '../components/CustomerScreen';
import { Chevron } from '../components/icons';
import { LegalLinks } from '../components/LegalLinks';
import { SupportContacts } from '../components/SupportContacts';
import { useT } from '../i18n/LanguageProvider';

const faqKeys = ['prices', 'urgent', 'time', 'quote', 'payment', 'warranty', 'complaint', 'masters'] as const;

export default function HelpPage() {
  const t = useT();
  const paid = useSubscriptionEnabled();
  const ids = useId();
  return (
    <Screen title={t.help.title} headerLogout={false}>
      <BackLink to="/">{t.categories.back}</BackLink>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">{t.help.title}</h1>

      <SupportContacts title={t.help.contactTitle} />

      <section aria-labelledby={`${ids}-faq`} className="flex flex-col gap-3">
        <h2 id={`${ids}-faq`} className="m-0 font-display text-lg leading-snug font-semibold">
          {t.help.faqTitle}
        </h2>
        <div className="glass rise box-border flex flex-col overflow-hidden rounded-[22px]">
          {faqKeys.map((key) => (
            <details key={key} className="group border-b border-line last:border-b-0">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 text-base leading-snug font-semibold [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">{t.help.faq[key].question}</span>
                <Chevron className="text-brand-ink transition-transform duration-200 group-open:rotate-90" />
              </summary>
              <p className="m-0 px-4 pb-4 text-[15px] leading-relaxed text-muted">{key === 'masters' && !paid ? t.help.mastersAnswerFree : t.help.faq[key].answer}</p>
            </details>
          ))}
        </div>
      </section>

      <LegalLinks />
    </Screen>
  );
}
