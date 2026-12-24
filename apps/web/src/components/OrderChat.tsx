import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { errorText } from '../api/errors';
import { useT } from '../i18n/LanguageProvider';
import { MESSAGE_MAX, useOrderChat, useSendMessage, type ChatRole } from '../orders/chat';
import { formatDate, formatDay, formatTime } from '../orders/format';
import { Button } from './Button';
import { FormError } from './FormError';

export function OrderChat({
  role,
  orderId,
  hideEmpty = false,
}: {
  role: ChatRole;
  orderId: number;
  hideEmpty?: boolean;
}) {
  const t = useT();
  const ids = useId();
  const chat = useOrderChat(role, orderId);
  const send = useSendMessage(role, orderId);
  const [text, setText] = useState('');
  const [missing, setMissing] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const count = chat.data?.messages.length ?? 0;
  const titleId = `${ids}-title`;
  const fieldId = `${ids}-field`;
  const errorId = `${ids}-error`;

  useEffect(() => {
    const log = logRef.current;
    if (log) {
      log.scrollTop = log.scrollHeight;
    }
  }, [count]);

  if (!chat.data || (hideEmpty && count === 0)) {
    return null;
  }

  const { messages, open } = chat.data;
  const admin = role === 'admin';
  const today = formatDay(new Date().toISOString(), t);
  const message = missing ? t.errors.MESSAGE_INVALID : send.error ? errorText(send.error, t) : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (send.isPending) {
      return;
    }
    const trimmed = text.trim();
    if (!trimmed) {
      setMissing(true);
      return;
    }
    setMissing(false);
    send.mutate(trimmed, { onSuccess: () => setText('') });
  };

  return (
    <section aria-labelledby={titleId} className="glass box-border flex flex-col gap-3 rounded-[22px] p-4">
      <h2 id={titleId} className="m-0 text-base font-semibold">
        {t.chat.title}
      </h2>
      {messages.length === 0 ? (
        <div className="flex flex-col gap-0.5">
          <p className="m-0 text-base font-medium">{t.chat.empty}</p>
          {open && !admin && <p className="m-0 text-sm text-muted">{t.chat.emptyHint}</p>}
        </div>
      ) : (
        <div
          ref={logRef}
          role="log"
          aria-labelledby={titleId}
          tabIndex={0}
          className="-mx-1 max-h-[380px] overflow-y-auto rounded-[14px] px-1 outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
            {messages.map((item) => {
              const right = admin ? item.from === 'master' : item.mine;
              const own = !admin && item.mine;
              const who = own ? t.chat.you : t.chat[item.from];
              const time =
                formatDay(item.createdAt, t) === today
                  ? formatTime(item.createdAt)
                  : formatDate(item.createdAt, t);
              return (
                <li key={item.id} className={`flex flex-col gap-1 ${right ? 'items-end' : 'items-start'}`}>
                  <span className={admin ? 'px-1 text-xs font-semibold text-muted' : 'sr-only'}>{who}</span>
                  <p
                    className={`m-0 box-border max-w-[85%] rounded-[18px] px-3.5 py-2.5 text-base leading-snug break-words whitespace-pre-line ${
                      own || (admin && right)
                        ? 'rounded-br-[6px] bg-brand text-on-brand'
                        : 'glass rounded-bl-[6px] text-ink'
                    }`}
                  >
                    {item.text}
                  </p>
                  <time dateTime={item.createdAt} className="px-1 text-xs text-muted tabular-nums">
                    {time}
                  </time>
                </li>
              );
            })}
          </ol>
        </div>
      )}
      {open && !admin && (
        <form onSubmit={submit} noValidate className="flex flex-col gap-2">
          <label
            htmlFor={fieldId}
            className="text-[11px] font-semibold tracking-[0.08em] text-brand-ink uppercase"
          >
            {t.chat.label}
          </label>
          <textarea
            id={fieldId}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setMissing(false);
              if (send.error) {
                send.reset();
              }
            }}
            rows={2}
            maxLength={MESSAGE_MAX}
            aria-describedby={message ? errorId : undefined}
            aria-invalid={message ? true : undefined}
            className="box-border w-full resize-none rounded-[14px] border border-line-strong bg-surface px-4 py-3 font-sans text-base text-ink outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
          />
          <Button type="submit" variant="primary" busy={send.isPending} disabled={send.isPending}>
            {t.chat.send}
          </Button>
        </form>
      )}
      {!open && <p className="m-0 text-sm text-muted">{t.chat.closed}</p>}
      <FormError id={errorId} message={message} />
    </section>
  );
}
