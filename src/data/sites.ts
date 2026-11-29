type SiteBase = { id: string; label: string; lang?: 'en' | 'zh-Hant' };
export type LiveSite = SiteBase & { status: 'live'; url: string; external?: boolean };
export type SiteEntry = LiveSite | (SiteBase & { status: 'planned' });

// Planned sites intentionally have no URL; switching to live requires a destination.
export const sites: SiteEntry[] = [
  { id: 'life', label: 'No See Bye', lang: 'en', status: 'live', url: 'https://life.tingjieli.shop' },
  { id: 'lab', label: 'See Again', lang: 'en', status: 'live', url: 'https://library.tingjieli.shop/' },
  { id: 'big', label: '大大怪', lang: 'zh-Hant', status: 'planned' },
  { id: 'little', label: '小小怪', lang: 'zh-Hant', status: 'planned' },
];
