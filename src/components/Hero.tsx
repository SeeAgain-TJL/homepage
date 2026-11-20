import { useEffect, useState } from 'react';
import styles from './Hero.module.css';

const media = '/images/hero/seceda';
const portraitQuery = '(max-width: 720px) and (orientation: portrait)';
const uhdQuery = '(min-width: 2400px), (min-width: 1440px) and (min-resolution: 1.75dppx)';
const motionQuery = '(prefers-reduced-motion: reduce)';

function getShot() {
  if (matchMedia(motionQuery).matches) return null;
  if (matchMedia(portraitQuery).matches) return 'portrait';
  return matchMedia(uhdQuery).matches ? 'uhd' : 'wide';
}

function OpeningShot({ source }: { source: string }) {
  const [ready, setReady] = useState(false);
  return <video className={styles.video} data-visible={ready} src={`${media}/${source}.mp4`}
    muted autoPlay playsInline preload="metadata" aria-hidden="true" disablePictureInPicture
    onPlaying={() => setReady(true)} onError={() => setReady(false)} />;
}

export function Hero() {
  const [shot, setShot] = useState(getShot);
  const [intro, setIntro] = useState(true);

  useEffect(() => {
    const queries = [portraitQuery, uhdQuery, motionQuery].map(q => matchMedia(q));
    const update = () => setShot(getShot());
    queries.forEach(q => q.addEventListener('change', update));
    const timer = window.setTimeout(() => setIntro(false), 3000);
    return () => {
      queries.forEach(q => q.removeEventListener('change', update));
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <section className={styles.hero} aria-labelledby="home-title" data-intro={intro}>
      <picture className={styles.poster} aria-hidden="true">
        <source media={portraitQuery}
          srcSet={`${media}/portrait-720.webp 720w, ${media}/portrait-1200.webp 1200w`}
          sizes="(max-aspect-ratio: 2/3) 67vh, 100vw" />
        <img src={`${media}/still-1920.webp`}
          srcSet={`${media}/still-1440.webp 1440w, ${media}/still-1920.webp 1920w, ${media}/still-3840.webp 3840w`}
          sizes="(max-aspect-ratio: 16/9) 178vh, 100vw" alt="" width="1920" height="1080" fetchPriority="high" />
      </picture>
      {shot && <OpeningShot key={shot} source={shot} />}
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
