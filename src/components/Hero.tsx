import { useEffect, useState } from 'react';
import { Landscape } from './Landscape';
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
      <h1 id="home-title" className={styles.srOnly}>Tingjieli 的個人首頁</h1>
      <div className={styles.intro} aria-hidden={!intro}>
        <p className={styles.quote} lang="en">
          <span>Fear knocks.</span>{' '}
          <em>Courage opens the door.</em>
        </p>
      </div>
      <div className={styles.afterword} lang="en" aria-hidden={intro}>
        <h2 className={styles.headline}>Build your <em>future</em> now</h2>
        <p className={styles.caption}>If you want something you’ve never had, you have to do something you’ve never done.</p>
      </div>
      <footer className={styles.signoff} aria-label="個人簡介" aria-hidden={intro}>
        <div className={styles.signoffContent}>
          <div lang="en">
            <p className={styles.kicker}>TINGJIELI · PERSONAL SPACE</p>
            <h2 className={styles.signoffTitle}>A life in <em>progress.</em></h2>
            <p className={styles.signoffNote}>Things I build, places I explore, and moments I want to remember.</p>
          </div>
          <div className={styles.translation} lang="zh-Hans">
            <p className={styles.translationTitle}>人生，未完待续。</p>
            <p className={styles.signoffNote}>记录我所创建的事物、探索的地方，以及那些值得珍藏的瞬间。</p>
          </div>
        </div>
      </footer>
    </section>
  );
}
