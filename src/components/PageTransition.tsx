import { useEffect, useState } from 'react';
import { LEAVE_EVENT } from '../lib/navigate';
import styles from './PageTransition.module.css';

/** 跳转到其他子站前的黑场淡出 */
export function PageTransition() {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const onLeave = () => setLeaving(true);
    // 从子站返回（bfcache）时重置黑场
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setLeaving(false);
    };
    window.addEventListener(LEAVE_EVENT, onLeave);
    window.addEventListener('pageshow', onShow);
    return () => {
      window.removeEventListener(LEAVE_EVENT, onLeave);
      window.removeEventListener('pageshow', onShow);
    };
  }, []);

  return <div className={`${styles.curtain} ${leaving ? styles.leaving : ''}`} aria-hidden="true" />;
}
