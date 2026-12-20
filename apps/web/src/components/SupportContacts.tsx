import { useId } from 'react';
import { useT } from '../i18n/LanguageProvider';
import { formatPhone } from '../orders/format';
import { supportContacts } from '../support/contacts';
import { PhoneIcon } from './icons';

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

function MailIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

const outlineLink =
  'press box-border flex min-h-14 items-center gap-3 rounded-[14px] border-[1.5px] border-brand-ink bg-surface px-4 py-2 text-brand-ink no-underline';

export function SupportContacts({ title }: { title: string }) {
  const t = useT();
  const id = useId();
  const { phone, telegram, mail } = supportContacts();
  return (
    <section aria-labelledby={id} className="glass rise box-border flex flex-col gap-3 rounded-[22px] p-4">
      <h2 id={id} className="m-0 font-display text-lg leading-snug font-semibold">
        {title}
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
          className={outlineLink}
        >
          <TelegramIcon />
          <span className="flex min-w-0 flex-col">
            <span className="text-base leading-snug font-semibold">{t.help.telegram}</span>
            <span className="sr-only">{`(${t.help.newTab})`}</span>
          </span>
        </a>
      )}
      {mail && (
        <a href={`mailto:${mail}`} className={outlineLink}>
          <MailIcon />
          <span className="flex min-w-0 flex-col">
            <span className="text-base leading-snug font-semibold">{t.legal.contactMail}</span>
            <span className="text-sm leading-snug break-all">{mail}</span>
          </span>
        </a>
      )}
      {!phone && !telegram && !mail && (
        <p className="m-0 text-base leading-snug text-muted">{t.help.noContacts}</p>
      )}
    </section>
  );
}
