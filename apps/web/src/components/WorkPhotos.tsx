import { useId, type ReactNode } from 'react';
import { useT } from '../i18n/LanguageProvider';

type Photo = { id: number };

export function WorkPhotoGrid({ photos, srcOf }: { photos: Photo[]; srcOf: (id: number) => string }) {
  const t = useT();
  return (
    <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0">
      {photos.map((photo, index) => {
        const number = String(index + 1);
        const src = srcOf(photo.id);
        return (
          <li key={photo.id} className="pop aspect-square overflow-hidden rounded-[14px] bg-brand-tint">
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.workPhotos.open(number)}
              className="press block size-full rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <img
                src={src}
                alt={t.workPhotos.photo(number)}
                width={160}
                height={160}
                loading="lazy"
                className="size-full object-cover"
              />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export function WorkPhotosSection({
  photos,
  srcOf,
  aside,
  children,
}: {
  photos: Photo[];
  srcOf: (id: number) => string;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const t = useT();
  const id = useId();
  if (photos.length === 0 && !children) {
    return null;
  }
  return (
    <section aria-labelledby={id} className="glass box-border flex flex-col gap-3 rounded-[22px] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="m-0 text-base font-semibold">
          {t.workPhotos.title}
        </h2>
        {aside}
      </div>
      {children}
      {photos.length > 0 && <WorkPhotoGrid photos={photos} srcOf={srcOf} />}
    </section>
  );
}
