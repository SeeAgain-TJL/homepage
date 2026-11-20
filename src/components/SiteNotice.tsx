import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { SiteEntry } from '../data/sites';
import styles from './SiteNotice.module.css';

type PlannedSite = Extract<SiteEntry, { status: 'planned' }>;

export function SiteNotice({ site }: { site: PlannedSite }) {
  useEffect(() => {
    const original = document.title;
    document.title = `${site.label} · 尚未開放 | TJL`;
    return () => { document.title = original; };
  }, [site.label]);

  return (
    <main className={styles.notice} aria-labelledby="site-title">
      <div className={styles.message}>
        <h1 id="site-title" lang={site.lang}>{site.label}</h1>
        <p>這個站點仍在規劃中，尚未開放。</p>
        <a href="/"><ArrowLeft size={15} aria-hidden="true" /> 返回首頁</a>
      </div>
    </main>
  );
}
