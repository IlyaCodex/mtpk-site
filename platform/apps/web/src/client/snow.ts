/**
 * Снег на всех страницах (админка «Праздники» → «Снег на всём сайте»): холст canvas.site-snow
 * поверх страницы — сквозь него щёлкается, окна, просмотр фото и меню выше (styles/holiday.css).
 * Рисует только в своём окне data-from…data-to (мс UTC) по часам браузера; при «уменьшить
 * движение» в системе не рисуется вовсе, на скрытой вкладке стоит. Снежинки видны и на белом, и
 * на тёмном фоне: белая середина с голубоватой каймой, ближние — шестилучевые. Частиц — по площади
 * окна, чёткость холста — не выше 1,5×: эффект лёгкий и на телефоне.
 */

interface Flake {
  x: number;
  y: number;
  /** радиус, px */
  r: number;
  vx: number;
  vy: number;
  /** покачивание: фаза, её скорость, размах (px) */
  phase: number;
  freq: number;
  amp: number;
  /** прозрачность */
  a: number;
  /** поворот лучевой снежинки и его скорость */
  rot: number;
  vr: number;
  sprite: HTMLCanvasElement;
  crystal: boolean;
}

/** одна снежинка на столько px² окна, но не меньше min и не больше max */
const DENSITY = { per: 16000, min: 24, max: 110 };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function sprite(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = el.height = size;
  const c = el.getContext('2d');
  if (c) draw(c, size);
  return el;
}

/** Мягкая снежинка: почти белая с голубизной, сплошная — на белом фоне видна точкой, не колечком. */
const soft = () =>
  sprite(64, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(236,244,252,1)');
    g.addColorStop(0.45, 'rgba(205,225,245,0.92)');
    g.addColorStop(0.75, 'rgba(178,205,234,0.4)');
    g.addColorStop(1, 'rgba(178,205,234,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  });

/** Шестилучевая снежинка с веточками: голубоватая тень под белыми лучами. */
const crystal = () =>
  sprite(64, (c, s) => {
    const h = s / 2;
    const arm = s * 0.42;
    const rays = (width: number, color: string) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        c.save();
        c.translate(h, h);
        c.rotate((i * Math.PI) / 3);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -arm);
        // веточки — на середине и ближе к концу луча
        for (const [at, len] of [
          [0.48, 0.24],
          [0.74, 0.16],
        ] as const) {
          c.moveTo(0, -arm * at);
          c.lineTo(arm * len, -arm * (at + len * 0.9));
          c.moveTo(0, -arm * at);
          c.lineTo(-arm * len, -arm * (at + len * 0.9));
        }
        c.stroke();
        c.restore();
      }
    };
    rays(5.2, 'rgba(110,150,196,0.32)');
    rays(2.6, 'rgba(246,250,255,0.98)');
    const core = c.createRadialGradient(h, h, 0, h, h, s * 0.14);
    core.addColorStop(0, 'rgba(255,255,255,1)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = core;
    c.fillRect(0, 0, s, s);
  });

/** Окно снега открыто сейчас (холст несёт его с собой: страница могла собраться раньше). */
export function snowOn(canvas: HTMLCanvasElement, now = Date.now()): boolean {
  return now >= Number(canvas.dataset.from) && now < Number(canvas.dataset.to);
}

export function initSnow(canvas: HTMLCanvasElement): void {
  if (!snowOn(canvas) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = canvas.getContext('2d');
  if (!c) return;
  const sprites = { soft: soft(), crystal: crystal() };
  const flakes: Flake[] = [];
  let w = 0;
  let h = 0;

  /** Новая снежинка (или перезапуск ушедшей вниз). first — при первом заполнении: по всей высоте. */
  const spawn = (f: Flake, first: boolean) => {
    // три слоя глубины: дальние — мелкие, медленные и прозрачные, ближние — крупные
    const layer = Math.random() < 0.5 ? 0 : Math.random() < 0.66 ? 1 : 2;
    f.crystal = layer === 2 && Math.random() < 0.55;
    f.sprite = f.crystal ? sprites.crystal : sprites.soft;
    f.r = f.crystal ? rand(4.5, 7) : [rand(1.1, 1.7), rand(1.8, 2.6), rand(2.8, 3.8)][layer]!;
    f.vy = [rand(14, 24), rand(24, 40), rand(40, 62)][layer]!;
    f.vx = rand(3, 11);
    f.amp = [6, 10, 15][layer]!;
    f.freq = rand(0.45, 1.1);
    f.phase = rand(0, Math.PI * 2);
    f.a = [rand(0.4, 0.55), rand(0.6, 0.78), rand(0.82, 0.96)][layer]!;
    f.rot = rand(0, Math.PI);
    f.vr = rand(-0.5, 0.5);
    f.x = rand(-20, w + 20);
    f.y = first ? rand(-10, h) : rand(-28, -8);
  };

  const fill = () => {
    const target = Math.round(Math.min(DENSITY.max, Math.max(DENSITY.min, (w * h) / DENSITY.per)));
    while (flakes.length < target) {
      const f = { x: 0, y: 0, r: 1, vx: 0, vy: 0, phase: 0, freq: 1, amp: 0, a: 1, rot: 0, vr: 0, sprite: sprites.soft, crystal: false };
      spawn(f, true);
      flakes.push(f);
    }
    flakes.length = target;
  };
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    fill();
  };

  let raf = 0;
  let last = 0;
  let running = false;
  let over = false;
  const frame = (t: number) => {
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
    last = t;
    c.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.phase += f.freq * dt;
      f.x += (f.vx + Math.cos(f.phase) * f.amp * 0.8) * dt;
      f.y += f.vy * dt;
      if (f.y > h + 14 || f.x > w + 26) spawn(f, false);
      const d = f.r * (f.crystal ? 2.4 : 4);
      c.globalAlpha = f.a;
      if (f.crystal) {
        f.rot += f.vr * dt;
        c.save();
        c.translate(f.x, f.y);
        c.rotate(f.rot);
        c.drawImage(f.sprite, -d / 2, -d / 2, d, d);
        c.restore();
      } else c.drawImage(f.sprite, f.x - d / 2, f.y - d / 2, d, d);
    }
    c.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  };
  const start = () => {
    if (running || over || document.hidden) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  window.addEventListener('resize', resize, { passive: true });
  resize();
  // Полноэкранная история закрывает всю страницу, в том числе холст со снегом.
  const story = document.querySelector<HTMLDialogElement>('#foundry-story');
  const sync = () => document.hidden || story?.open ? stop() : start();
  if (story) new MutationObserver(sync).observe(story, { attributes: true, attributeFilter: ['open'] });
  document.addEventListener('visibilitychange', sync);
  sync();
  canvas.classList.add('is-on');
  // страница открыта до конца окна — снег тихо уходит
  const left = Number(canvas.dataset.to) - Date.now();
  if (left < 2 ** 31 - 1) {
    window.setTimeout(() => {
      over = true;
      canvas.classList.remove('is-on');
      window.setTimeout(stop, 1500);
    }, left);
  }
}
