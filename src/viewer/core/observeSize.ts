/** Подписка на размер элемента. Возвращает функцию отписки. */
export function observeSize(el: HTMLElement, onResize: (width: number, height: number) => void): () => void {
  const notify = () => onResize(el.clientWidth || 1, el.clientHeight || 1);
  const observer = new ResizeObserver(notify);
  observer.observe(el);
  notify();
  return () => observer.disconnect();
}
