import { ArrowUpRight, Mail, Plus } from 'lucide-react';
import { sites } from '../data/sites';
import { SiteLink } from './SiteLink';
import styles from './Navbar.module.css';

export function Navbar() {
  return (
    <header className={styles.header}>
      <a href="/" className={styles.home} aria-current="page" aria-label="TJL 首頁">
        <img className={styles.mark} src="/tjl-mark.png" width="320" height="233" alt="" />
      </a>
      <nav className={styles.nav} aria-label="個人網站">
        {sites.map(site => <SiteLink key={site.id} site={site} />)}
      </nav>
      <div className={styles.contact}>
        <button type="button" className={styles.contactButton} lang="en" popoverTarget="contact-panel">
          Contact <Plus size={14} strokeWidth={1.7} aria-hidden="true" />
        </button>
        <aside id="contact-panel" popover="auto" className={styles.contactPanel} aria-label="聯絡方式">
          <a className={styles.email} href="mailto:13668016203@163.com">
            寫封郵件
            <Mail size={16} aria-hidden="true" />
          </a>
          <a href="https://github.com/SeeAgain-TJL/homepage/issues/new">
            在 GitHub 公開留言 <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </aside>
      </div>
    </header>
  );
}
