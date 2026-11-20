import { useEffect, type RefObject } from 'react';

const limit = (n: number, max: number) => Math.max(-max, Math.min(max, n));

/** One operator for the whole viewport. Crossing UI never recentres the shot.
 * Integrate a critically damped spring analytically: no overshoot on entry and
 * the same settling time on 60/120 Hz displays. No frames scheduled at rest. */
export function useViewfinder(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const frame = ref.current!;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const coarse = matchMedia('(pointer: coarse)');
    const events = new AbortController();
    const opt = { passive: true, signal: events.signal };
    let x = 0, y = 0, vx = 0, vy = 0, tx = 0, ty = 0, raf = 0, last = 0;
    let touch: { id: number; start: number; origin: number } | undefined;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const tick = (now: number) => {
      const dt = Math.min((now-last)/1000, .05), omega = 16, decay = Math.exp(-omega * dt);
      last = now;
      const dx = x-tx, dy = y-ty, ax = vx+omega*dx, ay = vy+omega*dy;
      x = tx+(dx+ax*dt)*decay; y = ty+(dy+ay*dt)*decay;
      vx = (vx-omega*ax*dt)*decay; vy = (vy-omega*ay*dt)*decay;
      const settled = Math.abs(tx-x)+Math.abs(ty-y)<.04 && Math.abs(vx)+Math.abs(vy)<.5;
      if (settled) { x=tx; y=ty; vx=vy=0; }
      frame.style.transform = `translate3d(${x.toFixed(3)}px,${y.toFixed(3)}px,0)`;
      raf = settled ? 0 : requestAnimationFrame(tick);
    };
    const aim = (a: number, b: number) => {
      tx = a; ty = b;
      if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
    window.addEventListener('pointerdown', e => {
      if (!motion.matches && e.isPrimary && e.pointerType === 'touch' && e.target instanceof Element && e.target.closest('section') && !e.target.closest('a,button,[data-ink]')) {
        touch = { id: e.pointerId, start: e.clientX, origin: x };
      }
    }, opt);
    window.addEventListener('pointermove', e => {
      if (motion.matches || !e.isPrimary || document.hidden) return;
      if (e.pointerType === 'touch') {
        if (touch?.id === e.pointerId) aim(limit(touch.origin + (e.clientX-touch.start)*.12, 12), 0);
      } else {
        aim(-limit(2*e.clientX/innerWidth-1, 1)*(coarse.matches ? 12 : 24),
            -limit(2*e.clientY/innerHeight-1, 1)*(coarse.matches ? 4 : 14));
      }
    }, opt);
    // Keep the framing on release; don't recoil when the pointer leaves the window.
    const release = () => { touch = undefined; };
    window.addEventListener('pointerup', release, opt);
    window.addEventListener('pointercancel', release, opt);
    const reset = () => { stop(); release(); x=y=vx=vy=tx=ty=0; frame.style.removeProperty('transform'); };
    motion.addEventListener('change', reset, opt);
    coarse.addEventListener('change', reset, opt);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { stop(); release(); tx=x; ty=y; vx=vy=0; }
    }, opt);
    return () => { events.abort(); reset(); };
  }, [ref]);
}
