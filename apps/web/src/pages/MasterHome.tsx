import type { ReactNode } from 'react';
import { MasterScreen } from '../components/CustomerScreen';
import { WarningIcon } from '../components/icons';
import { PageTitle } from '../components/PageTitle';
import { LoadError, Loading } from '../components/QueryState';
import { SupportContacts } from '../components/SupportContacts';
import { useT } from '../i18n/LanguageProvider';
import { useMasterProfile } from '../master/hooks';
import type { MasterProfile } from '../master/types';
import MasterApply from './MasterApply';
import MasterAvailablePage from './MasterAvailablePage';

type Inactive = Exclude<MasterProfile['status'], 'APPROVED'>;

export function InactiveNotice({ status }: { status: Inactive }) {
  const t = useT();
  const notice = t.master.inactive[status];
  return (
    <MasterScreen>
      <PageTitle>{notice.title}</PageTitle>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">{notice.title}</h1>
      {status === 'PENDING' ? (
        <section className="rise box-border flex items-start gap-3 rounded-[22px] bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_95%,white)] to-[color-mix(in_srgb,var(--color-brand)_80%,black)] p-4 text-on-brand shadow-[0_18px_34px_-16px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]">
          <span aria-hidden="true" className="mt-1.5 size-3 shrink-0 rounded-full bg-accent" />
          <p className="m-0 text-base leading-snug">{notice.text}</p>
        </section>
      ) : (
        <p className="m-0 flex items-start gap-2.5 rounded-[18px] border border-error/30 bg-error/10 p-3.5 text-base leading-snug font-medium text-error">
          <WarningIcon size={20} />
          {notice.text}
        </p>
      )}
      <SupportContacts title={t.help.contactTitle} />
    </MasterScreen>
  );
}

export function needsApplication(profile: MasterProfile): boolean {
  return profile.status === 'REJECTED' || (profile.status === 'PENDING' && profile.appliedAt === null);
}

export function RequireApproved({ children }: { children: ReactNode }) {
  const profile = useMasterProfile();
  if (profile.isPending) {
    return (
      <MasterScreen>
        <Loading />
      </MasterScreen>
    );
  }
  if (profile.isError && !profile.data) {
    return (
      <MasterScreen>
        <LoadError error={profile.error} onRetry={() => profile.refetch()} />
      </MasterScreen>
    );
  }
  if (needsApplication(profile.data)) {
    return <MasterApply profile={profile.data} />;
  }
  if (profile.data.status !== 'APPROVED') {
    return <InactiveNotice status={profile.data.status} />;
  }
  return <>{children}</>;
}

export default function MasterHome() {
  return (
    <RequireApproved>
      <MasterAvailablePage />
    </RequireApproved>
  );
}
