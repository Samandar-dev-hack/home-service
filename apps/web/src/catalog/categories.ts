import type { Dictionary } from '../i18n';

export type CategorySlug = 'elektr' | 'santexnika' | 'kafel' | 'eshik' | 'dezinfeksiya' | 'mebel' | 'malyarka';

type Strings = Dictionary['categories'];

export type Category = {
  slug: CategorySlug;
  titleKey: keyof Strings['titles'];
  subtitleKey: keyof Strings['subtitles'];
  services: ServiceKey[];
};

export const categories: Category[] = [
  {
    slug: 'elektr',
    titleKey: 'elektr',
    subtitleKey: 'elektr',
    services: ['elektrSocket', 'elektrLamp', 'elektrBreaker', 'elektrWiring', 'elektrLine', 'elektrOther'],
  },
  {
    slug: 'santexnika',
    titleKey: 'santexnika',
    subtitleKey: 'santexnika',
    services: [
      'santexnikaTap',
      'santexnikaLeak',
      'santexnikaToilet',
      'santexnikaHeater',
      'santexnikaClog',
      'santexnikaOther',
    ],
  },
  {
    slug: 'kafel',
    titleKey: 'kafel',
    subtitleKey: 'kafel',
    services: [
      'kafelSealant',
      'kafelReplace',
      'kafelGrout',
      'kafelBath',
      'kafelLay',
      'kafelBathtub',
      'kafelSink',
      'kafelToilet',
      'kafelWallToilet',
      'kafelMixer',
      'kafelMirror',
      'kafelOther',
    ],
  },
  {
    slug: 'eshik',
    titleKey: 'eshik',
    subtitleKey: 'eshik',
    services: ['eshikLock', 'eshikAdjust', 'eshikCloser', 'eshikInterior', 'eshikEntrance', 'eshikOther'],
  },
  {
    slug: 'dezinfeksiya',
    titleKey: 'dezinfeksiya',
    subtitleKey: 'dezinfeksiya',
    services: ['dezTarakan', 'dezKlop', 'dezRat', 'dezInsects', 'dezVirus', 'dezOther'],
  },
  {
    slug: 'mebel',
    titleKey: 'mebel',
    subtitleKey: 'mebel',
    services: [
      'mebelAssembly',
      'mebelKitchen',
      'mebelRepair',
      'mebelDisassemble',
      'mebelShelf',
      'mebelOther',
    ],
  },
  {
    slug: 'malyarka',
    titleKey: 'malyarka',
    subtitleKey: 'malyarka',
    services: [
      'malyarkaPaint',
      'malyarkaPutty',
      'malyarkaCeiling',
      'malyarkaWallpaper',
      'malyarkaPatch',
      'malyarkaOther',
    ],
  },
];

export type ServiceKey = keyof Strings['services'];

export function isCategorySlug(value: unknown): value is CategorySlug {
  return (
    value === 'elektr' || value === 'santexnika' || value === 'kafel' || value === 'eshik' ||
    value === 'dezinfeksiya' ||
    value === 'mebel' ||
    value === 'malyarka'
  );
}

export function formatAmount(amount: number): string {
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
