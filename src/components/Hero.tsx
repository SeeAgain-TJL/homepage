import { useEffect, useState } from 'react';
import { Landscape } from './Landscape';
import { Navbar } from './Navbar';
import styles from './Hero.module.css';

export function Hero() {
  const [intro, setIntro] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), 3000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <section className={styles.hero} aria-labelledby="home-title" data-intro={intro}>
      <Landscape />
      <Navbar />
      <h1 id="home-title" className={styles.srOnly}>Tingjieli 的個人首頁</h1>
      <div className={styles.intro} aria-hidden={!intro}>
        <p className={styles.quote} lang="en" data-ink>
          <span>Fear knocks.</span>{' '}
          <em>Courage opens the door.</em>
        </p>
      </div>
      <div className={styles.afterword} lang="en" aria-hidden={intro}>
        <h2 className={styles.headline} data-ink><span className={styles.titleInk}>Build your <em>future<svg aria-hidden="true" viewBox="0 0 100 9" preserveAspectRatio="none"><path pathLength="1" d="M2 7 Q40 0 98 4" /></svg></em> now</span></h2>
        <p className={styles.caption} data-ink>If you want something you’ve never had, you have to do something you’ve never done.</p>
      </div>
      <footer className={styles.signoff} aria-label="個人簡介" aria-hidden={intro}>
        <div className={styles.signoffContent}>
          <div className={styles.colophon} lang="en" data-ink>
            <p className={styles.kicker}>TINGJIELI · PERSONAL SPACE</p>
            <h2 className={styles.signoffTitle}>A life in <em>progress.</em></h2>
            <p className={styles.signoffNote}>Pessimists are always right; optimists keep moving forward.</p>
          </div>
          <div className={`${styles.colophon} ${styles.translation}`} lang="zh-Hans" data-ink>
            <p className={styles.translationTitle}>人生，未完待续。</p>
            <p className={styles.signoffNote}>悲观者总是正确，乐观者正在前行</p>
          </div>
        </div>
      </footer>
    </section>
  );
}
