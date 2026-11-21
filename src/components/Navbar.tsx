import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Mail, Plus } from 'lucide-react';
import { sites } from '../data/sites';
import { SiteLink } from './SiteLink';
import styles from './Navbar.module.css';

export function Navbar() {
  const navRef = useRef<HTMLElement>(null);
  const contactRef = useRef<HTMLDivElement>(null);
  const contactButton = useRef<HTMLButtonElement>(null);
  const [contactOpen, setContactOpen] = useState(false);

  useEffect(() => {
    if (!contactOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !contactRef.current?.contains(event.target)) setContactOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setContactOpen(false);
      contactButton.current?.focus();
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [contactOpen]);
  useEffect(() => {
    const nav = navRef.current!;
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let hovered: HTMLAnchorElement | null = null;
    const draw = () => {
      const link = hovered ?? nav.querySelector<HTMLAnchorElement>('a:focus-visible');
      if (!link) { delete nav.dataset.aim; delete nav.dataset.glide; return; }
      if (nav.dataset.aim) nav.dataset.glide = 'on';
      nav.style.setProperty('--aim-x', `${link.offsetLeft}px`);
      nav.style.setProperty('--aim-y', `${link.offsetTop + 5}px`);
      nav.style.setProperty('--aim-w', `${link.offsetWidth}px`);
      nav.style.setProperty('--aim-h', `${link.offsetHeight - 10}px`);
      nav.dataset.aim = 'on';
    };
    const aim = (e: PointerEvent) => {
      const link = e.target instanceof Element ? e.target.closest('a') : null;
      // Keep the pill in flight across the empty space between two links.
      if (link && link !== hovered) { hovered = link; draw(); }
    };
    const release = () => { hovered = null; draw(); };
    nav.addEventListener('pointerover', aim, options);
    nav.addEventListener('pointerleave', release, options);
    nav.addEventListener('pointercancel', release, options);
    nav.addEventListener('pointerup', e => { if (e.pointerType === 'touch') release(); }, options);
    nav.addEventListener('focusin', release, options);
    nav.addEventListener('focusout', () => queueMicrotask(draw), options);
    const observer = new ResizeObserver(draw);
    observer.observe(nav);
    return () => { listeners.abort(); observer.disconnect(); };
  }, []);
  return (
    <header className={styles.header}>
      <a href="/" className={styles.home} aria-current="page" aria-label="TJL 首頁">
        <span className={styles.signature}>
          <img className={styles.mark} src="/tjl-mark.png" width="320" height="233" alt="" />
          <svg className={styles.stroke} viewBox="0 0 80 9" aria-hidden="true"><path pathLength="1" d="M3 7 C18 3 42 1 68 3 L77 4" /></svg>
        </span>
      </a>
      <nav ref={navRef} className={styles.nav} aria-label="個人網站">
        {sites.map(site => <SiteLink key={site.id} site={site} />)}
      </nav>
      <div ref={contactRef} className={styles.contact} data-ink>
        <button
          ref={contactButton}
          type="button"
          className={styles.contactButton}
          lang="en"
          aria-controls="contact-panel"
          aria-expanded={contactOpen}
          onClick={() => setContactOpen(open => !open)}
        >
          Contact <Plus size={14} strokeWidth={1.7} aria-hidden="true" />
        </button>
        <aside id="contact-panel" hidden={!contactOpen} className={styles.contactPanel} aria-label="聯絡方式">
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
