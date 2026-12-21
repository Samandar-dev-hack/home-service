import type { District } from '../catalog/hooks';
import type { CategorySlug } from '../catalog/categories';
import type { Dictionary } from '../i18n';
import { useT } from '../i18n/LanguageProvider';
import { districtName, formatDate } from '../orders/format';

export function categoryNames(categories: CategorySlug[], t: Dictionary): string {
  return categories.map((slug) => t.categories.titles[slug]).join(', ');
}

export function districtNames(ids: number[], districts: District[] | undefined, t: Dictionary): string {
  return ids
    .map((id) => districtName(id, districts, t))
    .filter(Boolean)
    .join(', ');
}

export function MasterSummary({
  categories,
  districtIds,
  about,
  appliedAt,
  districts,
}: {
  categories: CategorySlug[];
  districtIds: number[];
  about: string;
  appliedAt: string | null;
  districts: District[] | undefined;
}) {
  const t = useT();
  const places = districtNames(districtIds, districts, t);
  return (
    <div className="flex flex-col gap-3">
      <dl className="m-0 flex flex-col gap-3">
        {categories.length > 0 && (
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">{t.master.summary.categories}</dt>
            <dd className="m-0 text-base font-medium">{categoryNames(categories, t)}</dd>
          </div>
        )}
        {places && (
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">{t.master.summary.districts}</dt>
            <dd className="m-0 text-base">{places}</dd>
          </div>
        )}
        {about && (
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">{t.master.summary.about}</dt>
            <dd className="m-0 text-base break-words whitespace-pre-line">{about}</dd>
          </div>
        )}
      </dl>
      {appliedAt && <p className="m-0 text-sm text-muted">{t.master.appliedAt(formatDate(appliedAt, t))}</p>}
    </div>
  );
}
