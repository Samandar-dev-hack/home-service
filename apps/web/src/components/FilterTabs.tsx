export type FilterTab<K extends string> = { key: K; label: string; count?: number; danger?: boolean };

export function FilterTabs<K extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: FilterTab<K>[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:px-0">
      <div role="group" aria-label={label} className="flex min-w-max gap-1 border-b border-line">
        {items.map((item) => {
          const on = item.key === value;
          const tone = item.danger ? 'text-error' : on ? 'text-brand-ink' : 'text-muted hover:text-ink';
          const line = on ? (item.danger ? 'border-error' : 'border-brand-ink') : 'border-transparent';
          const badge = item.danger
            ? 'bg-error/10 text-error'
            : on
              ? 'bg-brand-tint text-brand-ink'
              : 'bg-line/60 text-muted';
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(item.key)}
              className={`-mb-px flex min-h-12 items-center gap-2 border-0 border-b-[2.5px] border-solid bg-transparent px-3.5 font-sans text-[15px] transition-colors duration-200 ${
                on ? 'font-bold' : 'font-semibold'
              } ${tone} ${line}`}
            >
              {item.label}
              {item.count !== undefined && (
                <span
                  className={`inline-flex h-[22px] min-w-6 items-center justify-center rounded-full px-2 text-xs font-bold tabular-nums ${badge}`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
