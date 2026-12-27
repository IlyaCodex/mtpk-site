/** Ширина самого длинного слова, которое браузер разорвал между строками. */
function splitWidth(title: HTMLElement): number {
  const range = document.createRange();
  const nodes = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  let longest = 0;
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    for (const match of (node.nodeValue || '').matchAll(/[а-яёa-z]{4,}/gi)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const lines = Array.from(range.getClientRects());
      if (lines.length > 1) longest = Math.max(longest, lines.reduce((sum, r) => sum + r.width, 0));
    }
  }
  return longest;
}

export function initHeadingFit(): void {
  const titles = Array.from(document.querySelectorAll<HTMLElement>('h1, main h2, .scard__title, .situation-card__title'))
    .filter(el => /[а-яёa-z]{9}|\u00a0/i.test(el.textContent || '') && !el.style.fontSize);
  if (!titles.length) return;

  const fitted = new Set<HTMLElement>();
  const spaces = new Map<Node, string>();
  const fit = () => {
    for (const title of fitted) title.style.removeProperty('font-size');
    for (const [node, text] of spaces) node.nodeValue = text;
    fitted.clear();
    spaces.clear();
    if (window.innerWidth >= 1024) return;

    for (const title of titles) {
      if (!title.clientWidth) continue;
      let longest = splitWidth(title);
      if (!longest) continue;
      // Сначала разрешаем перенос между словами, в том числе перед <em>.
      if (title.textContent?.includes('\u00a0')) {
        const nodes = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
        for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
          if (!node.nodeValue?.includes('\u00a0')) continue;
          spaces.set(node, node.nodeValue);
          node.nodeValue = node.nodeValue.replace(/\u00a0/g, ' ');
        }
        longest = splitWidth(title);
      }
      if (longest > title.clientWidth) {
        const size = parseFloat(getComputedStyle(title).fontSize);
        const min = title.matches('h1') ? 20 : 14;
        const target = Math.floor(size * (title.clientWidth - 3) / longest);
        title.style.setProperty('font-size', Math.min(size, Math.max(min, target)) + 'px', 'important');
        fitted.add(title);
      }
    }
  };
  let width = window.innerWidth;
  const afterStyles = () => { void document.fonts.ready.then(fit); };
  afterStyles();
  if (document.readyState !== 'complete') window.addEventListener('load', afterStyles, { once: true });
  window.addEventListener('resize', () => {
    if (width === window.innerWidth) return;
    width = window.innerWidth;
    requestAnimationFrame(fit);
  });
}
