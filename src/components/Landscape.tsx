import { useEffect, useRef, useState } from 'react';
import styles from './Landscape.module.css';

const media = '/images/hero/seceda';
const portrait = '(max-width: 720px) and (orientation: portrait)';
const uhd = '(min-width: 2400px), (min-width: 1440px) and (min-resolution: 1.75dppx)';
const reduced = '(prefers-reduced-motion: reduce)';
const clamp = (v: number, n: number) => Math.max(-n, Math.min(n, v));

type ConnectionHint = { saveData?: boolean; downlink?: number; effectiveType?: string };
function getShot() {
  const net = (navigator as Navigator & { connection?: ConnectionHint }).connection;
  if (matchMedia(reduced).matches || net?.saveData) return null;
  const compact = (net?.downlink ?? Infinity) < 7 || /^(slow-2g|2g|3g)$/.test(net?.effectiveType ?? '');
  if (matchMedia(portrait).matches) return compact ? 'portrait-lite' : 'portrait';
  return compact ? 'wide-lite' : matchMedia(uhd).matches ? 'uhd' : 'wide';
}

function Film({ source }: { source: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current!;
    const controller = new AbortController();
    let url: string | undefined;
    let started = false;
    const load = async () => {
      // On constrained links a progressive start repeatedly drains the buffer.
      // Cache one complete short cycle; the camera moves on the poster meanwhile.
      const response = await fetch(`${media}/${source}.mp4?cut=cycle-1`, { signal: controller.signal });
      if (!response.ok) throw Error(`Film unavailable: ${response.status}`);
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      video.src = url;
      if (!document.hidden) await video.play();
    };
    const sync = () => {
      if (document.hidden) video.pause();
      else if (url) void video.play().catch(() => {});
      else if (!started) { started = true; void load().catch(() => { /* Poster stays interactive. */ }); }
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', sync);
      video.pause();
      if (url) { video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url); }
    };
  }, [source]);
  return <video ref={ref} className={styles.film} data-shot={source}
    muted loop playsInline disablePictureInPicture
    onPlaying={e => { e.currentTarget.dataset.visible = 'true'; }}
    onError={e => { e.currentTarget.dataset.visible = 'false'; }} />;
}

export function Landscape() {
  const frame = useRef<HTMLDivElement>(null);
  const [shot, setShot] = useState(getShot);
  useEffect(() => {
    const queries = [portrait, uhd, reduced].map(q => matchMedia(q));
    const update = () => setShot(getShot());
    queries.forEach(q => q.addEventListener('change', update));
    return () => queries.forEach(q => q.removeEventListener('change', update));
  }, []);

  useEffect(() => {
    if (!shot) return;
    const camera = frame.current!;
    const field = camera.closest('section')!;
    const events = new AbortController();
    const options = { passive: true, signal: events.signal };
    let drag: { id: number; x: number; y: number } | null = null;
    let x = 0, y = 0, targetX = 0, targetY = 0, scroll = 0;
    let raf = 0, last = 0;
    let box = field.getBoundingClientRect();
    // One compositor write per paint, independent of input device and refresh rate.
    const tick = (now: number) => {
      const gain = 1 - Math.exp(-Math.max(0, Math.min(now - last, 64)) / 105);
      last = now;
      x += (targetX - x) * gain;
      y += (targetY + scroll - y) * gain;
      const settled = Math.abs(targetX - x) + Math.abs(targetY + scroll - y) < .04;
      if (settled) { x = targetX; y = targetY + scroll; }
      camera.style.transform = `translate3d(${x.toFixed(3)}px, ${y.toFixed(3)}px, 0)`;
      raf = settled ? 0 : requestAnimationFrame(tick);
    };
    const paint = () => {
      if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
    const reset = () => { drag = null; targetX = targetY = 0; paint(); };
    const visibility = () => {
      camera.dataset.hidden = String(document.hidden);
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; reset(); }
      else paint();
    };
    const measure = () => { box = field.getBoundingClientRect(); scroll = clamp(-box.top * .06, 7); paint(); };
    field.addEventListener('pointerdown', e => {
      if (e.isPrimary && e.pointerType === 'touch') drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }, options);
    field.addEventListener('pointermove', e => {
      if (!e.isPrimary) return;
      if (e.pointerType === 'touch') {
        if (drag?.id !== e.pointerId) return;
        targetX = clamp((e.clientX - drag.x) * .15, 14);
        targetY = clamp((e.clientY - drag.y) * .1, 7);
      } else {
        targetX = clamp((.5 - (e.clientX - box.left) / box.width) * 26, 13);
        targetY = clamp((.5 - (e.clientY - box.top) / box.height) * 16, 8);
      }
      paint();
    }, options);
    field.addEventListener('pointerleave', reset, options);
    window.addEventListener('pointerup', e => { if (drag?.id === e.pointerId) reset(); }, options);
    window.addEventListener('pointercancel', reset, options);
    window.addEventListener('blur', reset, options);
    window.addEventListener('scroll', measure, options);
    window.addEventListener('resize', measure, options);
    document.addEventListener('visibilitychange', visibility, options);
    visibility();
    return () => { events.abort(); cancelAnimationFrame(raf); camera.style.removeProperty('transform'); };
  }, [shot]);

  return <div ref={frame} className={styles.camera} aria-hidden="true">
    <div className={styles.exposure}>
      <picture className={styles.poster}>
        <source media={portrait} srcSet={`${media}/portrait-720.webp 720w, ${media}/portrait-1200.webp 1200w`}
          sizes="(max-aspect-ratio: 2/3) 67vh, 100vw" />
        <img src={`${media}/still-1920.webp`} srcSet={`${media}/still-1440.webp 1440w, ${media}/still-1920.webp 1920w, ${media}/still-3840.webp 3840w`}
          sizes="(max-aspect-ratio: 16/9) 178vh, 100vw" alt="" width="1920" height="1080" fetchPriority="high" />
      </picture>
      {shot && <Film key={shot} source={shot} />}
    </div>
  </div>;
}
