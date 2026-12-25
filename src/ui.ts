/** Everything on the page around the room. */
import { me, next, projects, tour, type Place, type Project, type Spot } from './content';
import { links } from './page';
import { calm, coarse } from './env';

export const $ = <T extends HTMLElement = HTMLElement>(q: string, from: ParentNode = document) => from.querySelector<T>(q)!;
/** Builds elements from a string of HTML. */
export const make = <T extends HTMLElement = HTMLElement>(html: string) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild as T;
};

const ICONS = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  on: '<path d="M9 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  sun: '<circle cx="12" cy="12" r="4.200"/><path d="M12 2.500v2.700M12 18.800v2.700M2.500 12h2.700M18.800 12h2.700M5.300 5.300l1.900 1.900M16.800 16.800l1.900 1.900M18.700 5.300l-1.900 1.900M7.200 16.800l-1.900 1.900"/>',
  moon: '<path d="M20 14.200A8.200 8.200 0 0 1 9.800 4a8.200 8.200 0 1 0 10.200 10.200z"/>',
  sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.300 4.300 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  quiet: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
};
export const icon = (n: keyof typeof ICONS) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

export interface Page {
  id: Spot;
  name: string;
  kind?: string;
  line: string;
  stack?: string;
  slug: string;
  project?: Project;
  short: string;
}
const slug = (s: string) => s.toLowerCase().replace(/\s+/g, '-');
export const pages = Object.fromEntries(
  [...projects, ...next].flatMap((p): [Spot, Page][] =>
    p.id ? [[p.id, { ...p, id: p.id, slug: slug(p.name), project: p, short: p.name }]] : [],
  ),
) as Record<Spot, Page>;
pages.me = {
  id: 'me',
  name: 'Hi, I am Vansh',
  short: 'About me',
  line: me.about,
  stack: `I use ${me.skills}. Going deeper in ${me.learning}.`,
  slug: 'about',
};
pages.resume = { id: 'resume', name: 'Resume', short: 'Resume', line: 'One page, fresh from the printer.', slug: 'resume' };
pages.mail = { id: 'mail', name: 'Say hi', short: 'Say hi', line: 'Write a line and it flies out of the window.', slug: 'say-hi' };
pages.tv = { id: 'tv', name: 'Cat Run', short: 'Cat Run', line: 'Space or a tap makes the cat jump.', slug: 'cat-run' };
pages.nook = {
  id: 'nook',
  name: 'You found it',
  short: 'Behind the books',
  line: 'Every good room has a secret door. The best thing you can do in here is hire me.',
  slug: 'behind-the-books',
};

pages.snake = {
  id: 'snake',
  name: 'Ouroboros',
  short: 'Ouroboros',
  line: 'The snake that eats its own tail. It never ends, and it never moves.',
  slug: 'ouroboros',
};

/** A sheet of paper over the room. Closes with Esc, the button, or a click outside. */
export function sheet(id: string, label: string, body: Node | string, tools = '') {
  const d = make<HTMLDialogElement>(
      `<dialog id="${id}" class="over" aria-label="${label}"><div class="tools">${tools}<button class="round" data-close aria-label="Close">${icon('close')}</button></div><div class="body" tabindex="-1"></div></dialog>`,
    ),
    b = $('.body', d);
  if (typeof body === 'string') b.innerHTML = body;
  else b.append(body);
  const shut = () => {
    if (calm) return d.close();
    d.classList.add('leaving');
    setTimeout(() => {
      d.classList.remove('leaving');
      d.close();
    }, 220);
  };
  d.addEventListener('cancel', (e) => {
    e.preventDefault();
    shut();
  });
  d.addEventListener('click', (e) => {
    if (e.target === d || (e.target as Element).closest('[data-close]')) shut();
  });
  document.body.append(d);
  return {
    el: d,
    open() {
      if (!d.open) {
        d.showModal();
        d.scrollTop = 0;
        b.focus({ preventScroll: true });
      }
    },
    shut,
  };
}

export interface Hooks {
  visit(p: Spot): void;
  home(): void;
}

/** The parts that only exist when the room is there. */
export class UI {
  panel = make('<aside class="panel" aria-label="Details"><div class="inner"></div></aside>');
  bar = make(
    `<nav class="bar" aria-label="Places in the room"><button class="round" data-step="-1" aria-label="Previous place">${icon('back')}</button><div class="stops"><button data-stop="">Whole room</button>${tour.map((id) => `<button data-stop="${id}">${pages[id].short}</button>`).join('')}</div><button class="next" data-step="1" aria-label="Next place"><span>Next</span>${icon('on')}</button></nav>`,
  );
  pins = make('<div class="pins"></div>');
  hint = make('<p class="hint" aria-hidden="true"></p>');
  tag = make('<div class="tag" aria-hidden="true"></div>');
  toasts = make('<div class="toasts" role="status" aria-live="polite"></div>');
  bubbles = make('<div class="bubbles" aria-hidden="true"></div>');
  pin = {} as Record<Place, HTMLButtonElement>;
  time = make<HTMLButtonElement>(`<button class="round" data-when></button>`);
  sound = make<HTMLButtonElement>(`<button class="round"></button>`);
  count = make<HTMLButtonElement>('<button class="chip count"></button>');
  at: Spot | null = null;
  constructor(private hooks: Hooks) {
    document.body.append(this.pins, this.tag, this.bubbles, this.panel, this.bar, this.hint, this.toasts);
    const box = make('<span></span>');
    box.append(this.count, this.time, this.sound);
    $('.switches').append(box);
    for (const id of tour) {
      const b = (this.pin[id] = make<HTMLButtonElement>(
        `<button class="pin" tabindex="-1"><i></i><span>${pages[id].short}</span></button>`,
      ));
      b.onclick = () => hooks.visit(id);
      this.pins.append(b);
    }
    // The end of a card fades out for as long as there is more to scroll to.
    const { panel } = this,
      more = () => panel.classList.toggle('more', panel.scrollHeight - panel.scrollTop - panel.clientHeight > 18),
      grows = new ResizeObserver(more);
    panel.addEventListener('scroll', more, { passive: true });
    grows.observe(panel);
    grows.observe(panel.firstElementChild!);
    this.bar.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('button');
      if (b?.dataset.step) this.step(+b.dataset.step);
      else if (b?.dataset.stop) hooks.visit(b.dataset.stop as Place);
      else if (b) hooks.home();
    });
  }
  /** Goes along the tour. Past the ends you are back in the whole room. */
  step(by: number) {
    const i = this.at ? tour.indexOf(this.at as Place) + by : by > 0 ? 0 : tour.length - 1;
    if (i < 0 || i >= tour.length) this.hooks.home();
    else this.hooks.visit(tour[i]!);
  }

  show(id: Spot, controls?: HTMLElement | null) {
    this.at = id;
    const p = pages[id],
      q = p.project,
      inner = $('.inner', this.panel);
    inner.innerHTML = `${p.kind ? `<p class="kind">${p.kind}</p>` : ''}<h2 tabindex="-1">${p.name}</h2><p class="line">${p.line}</p>${p.stack ? `<p class="quiet">${p.stack}</p>` : ''}${q?.site || q?.code ? `<div class="acts">${links(q)}</div>` : ''}<div class="demo"></div>`;
    if (controls) $('.demo', inner).append(controls);
    this.panel.classList.add('open');
    this.panel.scrollTop = 0;
    document.body.classList.add('visiting');
    for (const b of this.bar.querySelectorAll<HTMLElement>('[data-stop]')) {
      const on = b.dataset.stop === id;
      b.setAttribute('aria-current', String(on));
      if (on) {
        const s = b.parentElement!;
        s.scrollTo({ left: b.offsetLeft - s.clientWidth / 2 + b.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' });
      }
    }
  }
  hide() {
    this.at = null;
    this.panel.classList.remove('open');
    document.body.classList.remove('visiting');
    for (const b of this.bar.querySelectorAll('[data-stop]')) b.setAttribute('aria-current', 'false');
  }

  private hintFor = 0;
  /** One short line that fades away by itself. */
  say(text: string, ms = 4200) {
    clearTimeout(this.hintFor);
    this.hint.textContent = text;
    this.hint.classList.toggle('on', !!text);
    if (text && ms) this.hintFor = window.setTimeout(() => this.hint.classList.remove('on'), ms);
  }
  toast(title: string, text = '', ms = 4600) {
    const t = make(`<div class="toast"><b></b><span></span></div>`);
    $('b', t).textContent = title;
    $('span', t).textContent = text;
    this.toasts.append(t);
    while (this.toasts.children.length > 2) this.toasts.firstElementChild!.remove();
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 400);
    }, ms);
  }
}
export { calm, coarse };
