import { useId, useState } from 'react';
import { errorText } from '../api/errors';
import { useT } from '../i18n/LanguageProvider';
import { useLinkTelegram, useTelegram, useUnlinkTelegram } from '../telegram/hooks';
import { Button } from './Button';
import { FormError } from './FormError';
import { CheckIcon } from './icons';

export function TelegramSection() {
  const t = useT();
  const id = useId();
  const status = useTelegram();
  const link = useLinkTelegram();
  const unlink = useUnlinkTelegram();
  const [url, setUrl] = useState<string | null>(null);

  if (!status.data?.enabled) {
    return null;
  }

  const connect = () => {
    if (link.isPending) {
      return;
    }
    link.mutate(undefined, {
      onSuccess: (next) => {
        setUrl(next);
        window.open(next, '_blank', 'noopener,noreferrer');
      },
    });
  };

  const disconnect = () => {
    if (unlink.isPending) {
      return;
    }
    unlink.mutate(undefined, { onSuccess: () => setUrl(null) });
  };

  return (
    <section aria-labelledby={id} className="glass rise box-border flex flex-col gap-3 rounded-[22px] p-4">
      <h2 id={id} className="m-0 text-base font-semibold">
        {t.telegram.title}
      </h2>
      {status.data.linked ? (
        <>
          <p className="m-0 flex items-center gap-2 text-sm font-semibold text-ok">
            <CheckIcon size={16} />
            {t.telegram.linked}
          </p>
          <FormError message={unlink.error ? errorText(unlink.error, t) : undefined} />
          <Button variant="outline" onClick={disconnect} busy={unlink.isPending} disabled={unlink.isPending}>
            {t.telegram.unlink}
          </Button>
        </>
      ) : (
        <>
          <p className="m-0 text-sm leading-snug text-muted">{t.telegram.hint}</p>
          <FormError message={link.error ? errorText(link.error, t) : undefined} />
          <Button variant="primary" onClick={connect} busy={link.isPending} disabled={link.isPending}>
            {t.telegram.connect}
          </Button>
          <div role="status" className="flex flex-col gap-1">
            {url && (
              <>
                <p className="m-0 text-sm leading-snug">{t.telegram.afterOpen}</p>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center self-start text-[15px] font-semibold text-brand-ink underline underline-offset-4"
                >
                  {t.telegram.openBot}
                </a>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
