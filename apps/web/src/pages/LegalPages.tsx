import { useId } from 'react';
import { BackLink, Screen } from '../components/CustomerScreen';
import { LegalLinks } from '../components/LegalLinks';
import { SupportContacts } from '../components/SupportContacts';
import type { Dictionary } from '../i18n';
import { useT } from '../i18n/LanguageProvider';

const LEGAL_UPDATED = '2026-12-24';

type LegalDocument = Dictionary['legal']['privacy'];

function LegalPage({ pick }: { pick: (t: Dictionary) => LegalDocument }) {
  const t = useT();
  const ids = useId();
  const doc = pick(t);
  return (
    <Screen title={doc.title} headerLogout={false}>
      <BackLink to="/">{t.categories.back}</BackLink>
      <div className="flex flex-col gap-2">
        <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">{doc.title}</h1>
        <p className="m-0 text-sm text-muted">
          {t.legal.updated} <time dateTime={LEGAL_UPDATED}>{LEGAL_UPDATED}</time>
        </p>
      </div>
      <p className="m-0 text-base leading-relaxed">{doc.lead}</p>
      {doc.sections.map((section, index) => (
        <section
          key={section.title}
          aria-labelledby={`${ids}-${index}`}
          className="glass box-border flex flex-col gap-2 rounded-[22px] p-4"
        >
          <h2 id={`${ids}-${index}`} className="m-0 font-display text-lg leading-snug font-semibold">
            {section.title}
          </h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="m-0 text-[15px] leading-relaxed text-muted">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
      <SupportContacts title={t.legal.contactTitle} />
      <LegalLinks withDeletion />
    </Screen>
  );
}

export function PrivacyPage() {
  return <LegalPage pick={(t) => t.legal.privacy} />;
}

export function TermsPage() {
  return <LegalPage pick={(t) => t.legal.terms} />;
}

export function DeletionPage() {
  return <LegalPage pick={(t) => t.legal.deletion} />;
}
