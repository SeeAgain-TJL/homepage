export const LEAVE_EVENT = 'tj:page-leave';
const LEAVE_DURATION = 420;

/**
 * 站内跳转到其他子站时，先播放一段短暂的淡出转场再离开。
 * 带修饰键（新标签页打开等）或外部链接时保持浏览器默认行为。
 */
export function handleSiteNavigation(event: React.MouseEvent<HTMLAnchorElement>, url: string, external?: boolean) {
  if (
    external ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return;

  event.preventDefault();
  window.dispatchEvent(new CustomEvent(LEAVE_EVENT));
  window.setTimeout(() => {
    window.location.href = url;
  }, LEAVE_DURATION);
}
