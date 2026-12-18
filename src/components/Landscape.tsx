import { useEffect, useRef, useState } from 'react';
import { useViewfinder } from '../lib/useViewfinder';
import styles from './Landscape.module.css';

const media = '/images/hero/seceda';
const portrait = '(max-width: 720px) and (orientation: portrait)';
const reduced = '(prefers-reduced-motion: reduce)';
type NetworkHint = EventTarget & { saveData?: boolean; effectiveType?: string };
const network = () => (navigator as Navigator & { connection?: NetworkHint }).connection;
type Shot = 'cloud-portrait' | 'cloud-wide';
function getShot(vertical: boolean): Shot | null {
  const net = network();
  if (!CSS.supports('mask-image', 'url(x)') || matchMedia(reduced).matches || net?.saveData || /^(slow-2g|2g)$/.test(net?.effectiveType ?? '')) return null;
  return vertical ? 'cloud-portrait' : 'cloud-wide';
}

// Set the fallback and responsive candidates to the same crop before mounting.
// WebKit can start fetching a detached img before it sees its parent picture.
const photos = {
  portrait: {
    src: media + '/portrait-720.webp',
    srcSet: media + '/portrait-720.webp 720w, ' + media + '/portrait-1200.webp 1200w',
    sizes: '(max-aspect-ratio: 2/3) 70svh, 105vw',
    width: 720, height: 1080,
  },
  wide: {
    src: media + '/still-1920.webp',
    srcSet: media + '/still-1440.webp 1440w, ' + media + '/still-1920.webp 1920w, ' + media + '/still-3840.webp 3840w',
    sizes: '(max-aspect-ratio: 16/9) calc(178svh + 52px), calc(100vw + 52px)',
    width: 1920, height: 1080,
  },
};

type Crop = keyof typeof photos;

function Plate({ crop, className, onReady }: { crop: Crop; className: string; onReady?: () => void }) {
  async function reveal(img: HTMLImageElement) {
    const src = img.currentSrc;
    try {
      if (img.decode) await img.decode();
    } catch {
      // The browser can discard a candidate when the viewport changes.
      return;
    }
    if (img.isConnected && img.currentSrc === src && img.complete && img.naturalWidth) onReady?.();
  }

  return (
    <picture className={className} aria-hidden="true">
      <img {...photos[crop]} alt="" fetchPriority="high" decoding="async"
        onLoad={onReady ? event => void reveal(event.currentTarget) : undefined} />
    </picture>
  );
}

function CloudPass({ shot }: { shot: Shot }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current!;
    const request = new AbortController();
    const layer = v.parentElement!;
    let url: string | undefined, loading = false, callback = 0;
    // Decode behind the plate first. A cold decoder can briefly starve even
    // with a complete Blob; never expose its startup freeze to the visitor.
    const present = () => {
      if (document.hidden || request.signal.aborted || layer.dataset.visible || callback) return;
      if (!v.requestVideoFrameCallback) { layer.dataset.visible = 'true'; return; }
      let consecutive = 0, last = 0;
      const check: VideoFrameRequestCallback = (_, f) => {
        callback = 0;
        if (document.hidden || request.signal.aborted) return;
        consecutive = f.expectedDisplayTime-last < 80 ? consecutive + 1 : 0;
        last = f.expectedDisplayTime;
        if (consecutive >= 5 && f.mediaTime >= .42) layer.dataset.visible = 'true';
        else callback = v.requestVideoFrameCallback(check);
      };
      callback = v.requestVideoFrameCallback(check);
    };
    v.addEventListener('playing', present);
    const play = () => { if (!document.hidden) void v.play().catch(() => { /* Static plate remains. */ }); };
    const load = async () => {
      const photo = layer.querySelector('img')!;
      const matte = new Image();
      matte.src = `${media}/${shot}-land.png`;
      // If either image is unavailable never uncover the video's blank terrain.
      await Promise.all([photo.decode(), matte.decode()]);
      if (request.signal.aborted) return;
      const res = await fetch(`${media}/${shot}.mp4`, { signal: request.signal });
      if (!res.ok) return;
      const body = await res.blob();
      if (request.signal.aborted) return;
      url = URL.createObjectURL(body);
      v.src = url;
      play();
    };
    const visibility = () => {
      if (document.hidden) v.pause();
      else if (url) play();
      else if (!loading) { loading = true; void load().catch(() => {}); }
    };
    visibility();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      request.abort(); document.removeEventListener('visibilitychange', visibility);
      v.removeEventListener('playing', present);
      if (callback) v.cancelVideoFrameCallback(callback);
      v.pause();
      if (url) { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
    };
  }, [shot]);
  return <div className={styles.pass} data-shot={shot}>
    <video ref={ref} className={styles.weather} data-shot={shot} muted loop playsInline disablePictureInPicture
      onError={e => { delete e.currentTarget.parentElement!.dataset.visible; }} />
    <Plate crop={shot === 'cloud-portrait' ? 'portrait' : 'wide'} className={styles.land} />
  </div>;
}

function Scene({ vertical }: { vertical: boolean }) {
  const [ready, setReady] = useState(false);
  const [shot, setShot] = useState(() => getShot(vertical));
  useEffect(() => {
    const events = new AbortController();
    const update = () => setShot(getShot(vertical));
    for (const signal of [matchMedia(reduced), network()]) {
      signal?.addEventListener('change', update, { signal: events.signal });
    }
    return () => events.abort();
  }, [vertical]);

  return <>
    <Plate crop={vertical ? 'portrait' : 'wide'} className={ready ? styles.loaded : styles.poster} onReady={() => setReady(true)} />
    {ready && shot && <CloudPass key={shot} shot={shot} />}
  </>;
}

export function Landscape() {
  const frame = useRef<HTMLDivElement>(null);
  const [vertical, setVertical] = useState(() => matchMedia(portrait).matches);
  useEffect(() => {
    const query = matchMedia(portrait);
    const update = () => setVertical(query.matches);
    query.addEventListener('change', update);
    update();
    return () => query.removeEventListener('change', update);
  }, []);
  useViewfinder(frame);

  // A rotated screen needs a fresh decode gate, even when motion is disabled.
  return <div ref={frame} className={styles.camera} aria-hidden="true">
    <Scene key={vertical ? 'portrait' : 'wide'} vertical={vertical} />
  </div>;
}
