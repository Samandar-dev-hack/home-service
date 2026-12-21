import type { District } from '../catalog/hooks';
import { useT } from '../i18n/LanguageProvider';
import { districtName } from '../orders/format';
import { CheckIcon } from './icons';

export function toggleItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}

export function DistrictChecks({
  districts,
  value,
  onChange,
}: {
  districts: District[];
  value: number[];
  onChange: (next: number[]) => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-2">
      {districts.map((district) => {
        const on = value.includes(district.id);
        return (
          <label
            key={district.id}
            className={`press box-border flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-[15px] font-semibold transition-colors duration-200 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${
              on ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface/75 text-ink'
            }`}
          >
            <input
              type="checkbox"
              checked={on}
              onChange={() => onChange(toggleItem(value, district.id))}
              className="sr-only"
            />
            {on && <CheckIcon size={13} />}
            {districtName(district.id, districts, t)}
          </label>
        );
      })}
    </div>
  );
}
