import { ArrowUpRight } from 'lucide-react';
import type { SiteEntry } from '../data/sites';
import { handleSiteNavigation } from '../lib/navigate';
import styles from './SiteLink.module.css';

export function SiteLink({ site }: { site: SiteEntry }) {
  const live = site.status === 'live';
  const href = live ? site.url : `/?site=${encodeURIComponent(site.id)}`;
  const external = live && site.external;

  return (
    <a
      className={styles.link}
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      onClick={live ? event => handleSiteNavigation(event, href, external) : undefined}
    >
      <span lang={site.lang}>{site.label}</span>
      {live && (
        <span className={styles.icon} aria-hidden="true">
          <ArrowUpRight size={13} strokeWidth={1.75} />
          <ArrowUpRight size={13} strokeWidth={1.75} />
        </span>
      )}
    </a>
  );
}
