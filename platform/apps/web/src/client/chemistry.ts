/** У автономного расчёта свой документ со своими стилями, диалогами и печатью. */
export function initChemistry(root: HTMLElement) {
  const frame = root.querySelector<HTMLIFrameElement>('iframe[data-chemistry]');
  if (!frame) return;
  let observer: ResizeObserver | undefined;
  const resize = () => {
    observer?.disconnect();
    const body = frame.contentDocument?.body;
    if (!body) return;
    observer = new ResizeObserver(() => {
      if (frame.clientWidth) frame.style.height = Math.ceil(body.getBoundingClientRect().height + 4) + 'px';
    });
    observer.observe(body);
  };
  frame.addEventListener('load', resize);
  resize();
}
