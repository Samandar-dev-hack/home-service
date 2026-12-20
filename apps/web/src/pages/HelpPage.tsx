import { useId } from 'react';
import { BackLink, Screen } from '../components/CustomerScreen';
import { Chevron, PhoneIcon } from '../components/icons';
import { useT } from '../i18n/LanguageProvider';
import { formatPhone } from '../orders/format';
import { supportContacts } from '../support/contacts';

const faqKeys = ['prices', 'urgent', 'time', 'quote', 'payment', 'warranty', 'complaint', 'masters'] as const;

function TelegramIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="shrink-0">
      <path
        d="M21.4 4.3 2.9 11.4c-1 .4-1 1.6.1 1.9l4.6 1.4 1.8 5.5c.3.8 1.3 1 1.9.4l2.6-2.4 4.7 3.5c.7.5 1.7.1 1.9-.8L23 5.5c.2-.9-.7-1.6-1.6-1.2Zm-3.2 3.6-8.4 7.6-.4 3.1-1.3-4 9.6-6.7c.4-.3.8.2.5.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function HelpPage() {
  const t = useT();
  const ids = useId();
  const { phone, telegram } = supportContacts();
  return (
    <Screen title={t.help.title} headerLogout={false}>
      <BackLink to="/">{t.categories.back}</BackLink>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">{t.help.title}</h1>

      <section
        aria-labelledby={`${ids}-contact`}
        className="glass rise box-border flex flex-col gap-3 rounded-[22px] p-4"
      >
        <h2 id={`${ids}-contact`} className="m-0 font-display text-lg leading-snug font-semibold">
          {t.help.contactTitle}
        </h2>
        {phone && (
          <a
            href={`tel:${phone}`}
            className="press sheen box-border flex min-h-14 items-center gap-3 rounded-[14px] border-0 bg-accent px-4 py-2 text-on-accent no-underline shadow-[0_10px_24px_-12px_rgb(199_154_0/0.8)]"
          >
            <PhoneIcon size={20} />
            <span className="flex min-w-0 flex-col">
              <span className="text-base leading-snug font-semibold">{t.help.call}</span>
              <span className="text-sm leading-snug tabular-nums">{formatPhone(phone)}</span>
            </span>
          </a>
        )}
        {telegram && (
          <a
            href={`https://t.me/${telegram}`}
            target="_blank"
            rel="noopener noreferrer"
            className="press box-border flex min-h-14 items-center gap-3 rounded-[14px] border-[1.5px] border-brand-ink bg-surface px-4 py-2 text-brand-ink no-underline"
          >
            <TelegramIcon />
            <span className="flex min-w-0 flex-col">
              <span className="text-base leading-snug font-semibold">{t.help.telegram}</span>
              <span className="sr-only">{`(${t.help.newTab})`}</span>
            </span>
          </a>
        )}
        {!phone && !telegram && <p className="m-0 text-base leading-snug text-muted">{t.help.noContacts}</p>}
      </section>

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
              <p className="m-0 px-4 pb-4 text-[15px] leading-relaxed text-muted">{t.help.faq[key].answer}</p>
            </details>
          ))}
        </div>
      </section>
    </Screen>
  );
}
