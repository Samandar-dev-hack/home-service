import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useAdminOverview } from '../admin/hooks';
import { errorText } from '../api/errors';
import { formatAmount } from '../catalog/categories';
import { Button } from '../components/Button';
import { AdminScreen } from '../components/CustomerScreen';
import { Chevron, ExternalIcon } from '../components/icons';
import { useT } from '../i18n/LanguageProvider';
import { panelUrl } from '../panel/host';

function Stat({ label, value, alert = false }: { label: string; value: number; alert?: boolean }) {
  return (
    <div className="box-border flex flex-col gap-1 rounded-[16px] border border-line bg-surface p-4">
      <span className="text-sm text-muted">{label}</span>
      <span
        className={`font-display text-[32px] font-bold leading-none tracking-tight ${alert ? 'text-error' : ''}`}
      >
        {value}
      </span>
    </div>
  );
}

function NavCard({
  to,
  href,
  label,
  strong = false,
  children,
}: {
  to?: string;
  href?: string;
  label: string;
  strong?: boolean;
  children?: ReactNode;
}) {
  const tone = strong
    ? 'bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_95%,white)] to-[color-mix(in_srgb,var(--color-brand)_80%,black)] text-on-brand shadow-[0_18px_34px_-16px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]'
    : 'glass text-ink';
  const className = `press box-border flex min-h-16 items-center gap-3 rounded-[18px] px-4 py-3 no-underline ${tone}`;
  const content = (
    <>
      <span className="min-w-0 flex-1 font-display text-lg leading-snug font-semibold">{label}</span>
      {children}
      {href ? <ExternalIcon size={22} /> : <Chevron />}
    </>
  );
  if (href) {
    return (
      <a href={href} className={className}>
        {content}
      </a>
    );
  }
  return (
    <Link to={to ?? '/admin'} className={className}>
      {content}
    </Link>
  );
}

export default function AdminHome() {
  const t = useT();
  const overview = useAdminOverview();
  const data = overview.data;

  return (
    <AdminScreen title={t.nav.home}>
      <h1 className="sr-only">{t.nav.home}</h1>
      {overview.isPending && (
        <p role="status" className="m-0 text-base text-muted">
          {t.loading}
        </p>
      )}
      {overview.isError && (
        <div role="alert" className="flex flex-col gap-3">
          <p className="m-0 text-base text-ink">{errorText(overview.error, t)}</p>
          <Button variant="outline" onClick={() => overview.refetch()}>
            {t.common.retry}
          </Button>
        </div>
      )}
      {data && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label={t.admin.newOrders} value={data.newOrders} />
          <Stat label={t.admin.waitingOrders} value={data.waitingOrders} alert={data.waitingOrders > 0} />
          <Stat label={t.admin.customers} value={data.customers} />
          <Stat label={t.admin.masters} value={data.masters} />
          <Stat label={t.admin.pendingMasters} value={data.pendingMasters} />
        </div>
      )}
      <nav aria-label={t.nav.label} className="grid gap-3 md:grid-cols-2">
        <NavCard to="/admin/buyurtmalar" label={t.admin.ordersLink} strong>
          {data && data.waitingOrders > 0 && (
            <span className="flex h-8 min-w-8 items-center justify-center rounded-full bg-error px-2.5 text-base font-bold text-on-error tabular-nums">
              <span aria-hidden="true">{data.waitingOrders}</span>
              <span className="sr-only">{t.admin.waitingBadge(String(data.waitingOrders))}</span>
            </span>
          )}
        </NavCard>
        <NavCard href={panelUrl('/admin/ustalar')} label={t.admin.mastersLink} strong>
          {data && data.pendingMasters > 0 && (
            <span className="flex h-8 min-w-8 items-center justify-center rounded-full bg-accent px-2.5 text-base font-bold text-on-accent tabular-nums">
              {data.pendingMasters}
            </span>
          )}
        </NavCard>
        <NavCard to="/admin/shikoyatlar" label={t.care.complaintsLink} strong>
          {data && data.openComplaints > 0 && (
            <span className="flex h-8 min-w-8 items-center justify-center rounded-full bg-error px-2.5 text-base font-bold text-on-error tabular-nums">
              <span aria-hidden="true">{data.openComplaints}</span>
              <span className="sr-only">{t.care.openBadge(String(data.openComplaints))}</span>
            </span>
          )}
        </NavCard>
        <NavCard to="/admin/hisob-kitob" label={t.care.paymentsLink} strong>
          {data && data.unpaidFees > 0 && (
            <span className="flex h-8 items-center justify-center rounded-full bg-accent px-3 text-[15px] font-bold whitespace-nowrap text-on-accent tabular-nums">
              <span aria-hidden="true">{t.categories.price.fixed(formatAmount(data.unpaidFees))}</span>
              <span className="sr-only">{t.care.unpaidLabel(formatAmount(data.unpaidFees))}</span>
            </span>
          )}
        </NavCard>
        <NavCard to="/admin/xizmatlar" label={t.admin.servicesLink} />
        <NavCard to="/admin/foydalanuvchilar" label={t.admin.usersLink} />
      </nav>
    </AdminScreen>
  );
}
