import type { CategorySlug } from '../catalog/categories';

export function CategoryIcon({ slug, size = 24 }: { slug: CategorySlug; size?: number }) {
  if (slug === 'elektr') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
        <path d="M13 2 4 14h6l-1 8 9-12h-6z" />
      </svg>
    );
  }
  if (slug === 'mebel' || slug === 'malyarka') {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {slug === 'mebel' ? (
          <>
            <rect x="4" y="3.5" width="16" height="15" rx="2" />
            <path d="M12 3.5v15M10 10.5v1.5M14 10.5v1.5M6.5 18.5V21M17.5 18.5V21" />
          </>
        ) : (
          <>
            <rect x="4" y="3.5" width="13" height="5.5" rx="1.5" />
            <path d="M17 6.25h2.5v5H11.5V14" />
            <rect x="10" y="14" width="3" height="7" rx="1" />
          </>
        )}
      </svg>
    );
  }
  if (slug === 'dezinfeksiya') {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9 8h5l1 3v9a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-9z" />
        <path d="M10 8V5h3v3M13 5h3.5" />
        <path d="M19 3.5v.01M20.5 6v.01M19 8.5v.01" />
      </svg>
    );
  }
  if (slug === 'eshik') {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M5 21V4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5V21M3 21h18" />
        <circle cx="15" cy="12.5" r="1.1" fill="currentColor" />
      </svg>
    );
  }
  if (slug === 'kafel') {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" />
        <path d="M12 3.5v17M3.5 12h17" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d="M12 2.5c3.6 4.4 6 7.7 6 11a6 6 0 0 1-12 0c0-3.3 2.4-6.6 6-11z" />
    </svg>
  );
}
