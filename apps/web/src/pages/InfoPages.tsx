import { Link } from 'react-router';
import { useSubscriptionEnabled } from '../catalog/hooks';
import { useMe } from '../auth/hooks';
import { InfoList, InfoPage, InfoSection, InfoText } from '../components/InfoPage';
import { SupportContacts } from '../components/SupportContacts';
import { useT } from '../i18n/LanguageProvider';
import { panelUrl } from '../panel/host';
import { siteCallLink } from '../site/nav';

const callClass =
  'press flex h-12 items-center rounded-[14px] bg-accent px-6 text-base font-bold text-on-accent no-underline lg:h-14 lg:px-8 lg:text-[17px]';

function CallLink() {
  const t = useT();
  const me = useMe();
  if (me.isPending) {
    return null;
  }
  const to = siteCallLink(me.data?.role);
  if (!to) {
    return null;
  }
  return (
    <Link to={to} className={callClass}>
      {t.site.nav.call}
    </Link>
  );
}

export function AboutPage() {
  const t = useT();
  const about = t.info.about;
  const principles = [
    about.principles.price,
    about.principles.checked,
    about.principles.warranty,
    about.principles.care,
  ];
  return (
    <InfoPage title={about.title} lead={about.lead}>
      <InfoSection title={about.whatTitle}>
        <InfoList items={about.what} />
      </InfoSection>
      <InfoSection title={about.whoTitle}>
        <InfoText>{about.who}</InfoText>
        <h3 className="m-0 mt-2 font-display text-lg font-semibold">{about.areaTitle}</h3>
        <InfoText>{about.area}</InfoText>
      </InfoSection>
      <InfoSection title={about.principlesTitle} wide>
        <ul className="m-0 grid list-none gap-4 p-0 lg:grid-cols-2">
          {principles.map((item) => (
            <li key={item.title} className="flex flex-col gap-1">
              <span className="font-display text-lg font-semibold">{item.title}</span>
              <span className="text-base leading-relaxed text-muted">{item.text}</span>
            </li>
          ))}
        </ul>
      </InfoSection>
      <div className="lg:col-span-2">
        <SupportContacts title={about.contactTitle} />
      </div>
    </InfoPage>
  );
}

export function HowPage() {
  const t = useT();
  const how = t.info.how;
  return (
    <InfoPage title={how.title} lead={how.lead} action={<CallLink />}>
      <ol className="m-0 grid list-none gap-4 p-0 lg:col-span-2 lg:grid-cols-2">
        {how.steps.map((step, index) => (
          <li key={step.title} className="glass box-border flex gap-4 rounded-[22px] p-5 lg:p-7">
            <span
              aria-hidden="true"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand font-display text-lg font-bold text-on-brand"
            >
              {index + 1}
            </span>
            <span className="flex flex-col gap-1">
              <span className="font-display text-lg font-semibold">{step.title}</span>
              <span className="text-base leading-relaxed text-muted">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </InfoPage>
  );
}

export function OrderGuidePage() {
  const t = useT();
  const guide = t.info.orderGuide;
  return (
    <InfoPage title={guide.title} lead={guide.lead} action={<CallLink />}>
      <InfoSection title={guide.accountTitle}>
        <InfoText>{guide.account}</InfoText>
      </InfoSection>
      <InfoSection title={guide.pricesTitle}>
        <InfoList items={guide.prices} />
      </InfoSection>
      <InfoSection title={guide.urgentTitle}>
        <InfoText>{guide.urgent}</InfoText>
      </InfoSection>
      <InfoSection title={guide.materialTitle}>
        <InfoText>{guide.material}</InfoText>
      </InfoSection>
      <InfoSection title={guide.paymentTitle}>
        <InfoText>{guide.payment}</InfoText>
      </InfoSection>
      <InfoSection title={guide.cancelTitle}>
        <InfoText>{guide.cancel}</InfoText>
      </InfoSection>
    </InfoPage>
  );
}

export function MastersInfoPage() {
  const t = useT();
  const masters = t.info.masters;
  const paid = useSubscriptionEnabled();
  return (
    <InfoPage title={masters.title} lead={masters.lead}>
      <InfoSection title={masters.whoTitle}>
        <InfoText>{masters.who}</InfoText>
        <h3 className="m-0 mt-2 font-display text-lg font-semibold">{masters.workTitle}</h3>
        <InfoText>{paid ? masters.work : masters.workFree}</InfoText>
      </InfoSection>
      <InfoSection title={masters.stepsTitle}>
        <InfoList items={masters.steps} ordered />
      </InfoSection>
      <InfoSection title={masters.rulesTitle}>
        <InfoList items={masters.rules} />
      </InfoSection>
      <InfoSection title={masters.panelTitle}>
        <InfoText>{masters.panelText}</InfoText>
        <a
          href={panelUrl('/kirish')}
          className="press flex h-12 items-center justify-center self-start rounded-[14px] border-[1.5px] border-brand-ink px-5 text-base font-semibold text-brand-ink no-underline"
        >
          {masters.panelLink}
        </a>
      </InfoSection>
      <div className="lg:col-span-2">
        <SupportContacts title={masters.contactTitle} />
      </div>
    </InfoPage>
  );
}

export function WarrantyPage() {
  const t = useT();
  const warranty = t.info.warranty;
  return (
    <InfoPage title={warranty.title} lead={warranty.lead}>
      <InfoSection title={warranty.coversTitle}>
        <InfoText>{warranty.covers}</InfoText>
      </InfoSection>
      <InfoSection title={warranty.howTitle}>
        <InfoList items={warranty.how} ordered />
      </InfoSection>
      <InfoSection title={warranty.notTitle}>
        <InfoList items={warranty.not} />
      </InfoSection>
      <InfoSection title={warranty.careTitle}>
        <InfoText>{warranty.care}</InfoText>
      </InfoSection>
    </InfoPage>
  );
}
