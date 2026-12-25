/** The room: who does what, and what the pointer, wheel and keys mean. */
import * as THREE from 'three';
import type { Files } from '../files';
import { projects, tour, type Place, type Spot } from '../content';
import { SECRETS, Secrets, type SecretId } from '../secrets';
import { isFlat, isPhone, whole } from '../frame';
import { $, coarse, icon, make, pages, UI } from '../ui';
import { ball } from './ball';
import { board } from './board';
import { Builder } from './build';
import { Cat } from './cat';
import { calm, clamp, Engine, pause, Spring, V } from './engine';
import { game } from './game';
import { globe } from './globe';
import { glows } from './glow';
import { mail } from './mail';
import { DAY, Mood } from './mood';
import { notes } from './notes';
import { phone } from './phone';
import { printer } from './printer';
import { Puffs } from './puffs';
import { shelf } from './shelf';
import { SHOTS } from './shots';
import { snake } from './snake';
import { Sound } from './sound';
import { terminal } from './terminal';
import { threads } from './threads';
import { toys } from './toys';
import type { Drag, Hit, Room, Stop } from './types';
import { weather } from './weather';
import { windows } from './windows';
import { World } from './world';

/** Where each label floats, and which things lead to which place. */
const PINS: Record<Place, [number, number, number]> = {
  me: [1.72, 3.36, -3.1],
  aero: [2.75, 4.78, -3.5],
  trip: [-4.1, 0.86, -0.42],
  sky: [-5.05, 4.32, -1.5],
  kisan: [0.62, 2.58, -2.4],
  note: [3.1, 0.7, 2.7],
  board: [-2.1, 3.06, -3.4],
  resume: [-1.87, 0.82, -2.6],
  mail: [-2.95, 1.86, -3.1],
};
const LEADS: [RegExp, Spot][] = [
  [/^(monitor|map_screen|keyboard|keys|mouse)$/, 'me'],
  [/^aeroboard$/, 'aero'],
  [/^(globe|globe_stand)$/, 'trip'],
  [/^(window|map_view|map_glass|sash|curtain)/, 'sky'],
  [/^(phone|map_phone)$/, 'kisan'],
  [/^(notebook|map_notebook|pencil)/, 'note'],
  [/^(whiteboard|map_whiteboard|marker|eraser)/, 'board'],
  [/^(printer|map_sheet)$/, 'resume'],
  [/^(postbox|plane)$/, 'mail'],
  [/^(tv|map_tv)$/, 'tv'],
  [/^(poster|map_poster|map_snake)$/, 'snake'],
];
const leads = (id: string) => LEADS.find(([m]) => m.test(id))?.[1] ?? null;
const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

export async function openRoom(
  canvas: HTMLCanvasElement,
  files: Files,
  progress: (k: number) => void,
  page: { openResume(): void; sheets: HTMLDialogElement[]; lost(why: unknown): void },
) {
  const e = new Engine(canvas),
    w = new World(e);
  await w.load(files, progress);
  const mood = new Mood(e, w.data, w.view),
    sound = new Sound(),
    puffs = new Puffs(e);
  let place: Spot | null = null,
    ready = false,
    built = false;
  w.meshes.map_view!.material = mood.view;
  w.beam.follow(e, mood);
  const ui = new UI({ visit: (p) => visit(p), home: () => home() });

  // ---------- Speech bubbles and little hops ----------
  const bubbles: { el: HTMLElement; at: THREE.Vector3; who: string; until: number }[] = [],
    hops = new Map<string, Spring>(),
    spot = { x: 0, y: 0, ok: false };
  const top = (id: string) => {
    const b = w.boxes[id];
    if (id === 'cat') return cat.at.clone().add(V(0.1, cat.awake ? 1.05 : 0.62, 0));
    if (!b) return V(0, 2, 0);
    const c = b.getCenter(V());
    c.y = Math.min(b.max.y + 0.05, 4.7);
    return c;
  };
  function say(text: string, over: string | THREE.Vector3, ms = 2100) {
    const who = typeof over === 'string' ? over : 'spot',
      old = bubbles.find((b) => b.who === who);
    if (old) {
      old.el.remove();
      bubbles.splice(bubbles.indexOf(old), 1);
    }
    const el = make('<div class="bubble"><span></span></div>');
    el.firstElementChild!.textContent = text;
    ui.bubbles.append(el);
    bubbles.push({ el, at: typeof over === 'string' ? top(over) : over.clone(), who, until: e.time + ms / 1000 });
    if (bubbles.length > 3) bubbles.shift()!.el.remove();
  }
  const bounce = (name: string, power = 1) => {
    if (calm) return;
    let s = hops.get(name);
    if (!s) hops.set(name, (s = new Spring(0, 0, 260, 11)));
    s.v += 3.2 * power;
  };

  const room: Room = {
    e,
    w,
    mood,
    ui,
    sound,
    at: () => place,
    visit: (p) => visit(p),
    home: () => home(),
    say,
    bounce,
    puff: (k, at, n) => puffs.add(k, at, n),
    secret: (id: SecretId) => {
      secrets.find(id);
    },
    openResume: page.openResume,
    openSecrets: () => secrets.open(),
  };
  const party = () => {
    mood.party = 8;
    sound.secret();
    puffs.add('star', V(0, 2.6, 0), 14);
  };
  const secrets = new Secrets(ui.count, (all, id) => {
    sound.secret();
    ui.toast(`Secret ${secrets.found.size} of ${Object.keys(SECRETS).length}`, SECRETS[id][0]);
    if (all)
      setTimeout(() => {
        party();
        ui.toast('You found them all', 'You are officially a friend of this room.', 9000);
      }, 1800);
  });

  // ---------- Everything you can play with ----------
  const cat = new Cat(room),
    win = windows(room, mood),
    term = terminal(room, { wipe: () => wipe(), disco: party, game: () => visit('tv') });
  const stops = { me: term.stop, nook: {} } as Record<Spot, Stop>,
    old = snake(room),
    others: Partial<Record<Spot, () => Stop>> = {
      aero: () => threads(room),
      trip: () => globe(room),
      sky: () => weather(room, win),
      kisan: () => phone(room),
      note: () => notes(room),
      board: () => board(room),
      resume: () => printer(room),
      mail: () => mail(room, win),
      tv: () => game(room),
    };
  for (const [id, start] of Object.entries(others)) {
    await pause();
    stops[id as Spot] = start();
  }
  stops.snake = old;
  await pause();
  const toy = toys(room, cat, party),
    roll = ball(room, cat, win),
    books = shelf(room);
  glows(e, w, mood);
  cat.onKey = (i) => term.paws('Key' + String.fromCharCode(65 + i), String.fromCharCode(97 + i));
  stops.nook.enter = () => books.show();
  stops.nook.controls = () => {
    const el = make(
      '<div class="row"><button class="btn hot" data-go="mail">Say hi</button><button class="btn" data-open="resume">See the resume</button></div>',
    );
    return el;
  };
  const builder = new Builder(e, w);
  function wipe() {
    room.secret('wipe');
    ui.say('', 0);
    builder.hide(() =>
      setTimeout(
        () => {
          ui.say('Good thing there is a backup.', 3600);
          builder.show();
        },
        calm ? 200 : 1100,
      ),
    );
  }

  // ---------- Walking around ----------
  /** When the labels started to show. */
  let seen = 0;
  /** Leaves space for the panel, the bars and the welcome text. */
  function layout() {
    const flat = isFlat(e.h),
      phone = isPhone(e.w, e.h),
      foot = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--foot')) || 0;
    if (!place) e.room = whole().room;
    else
      e.room = phone
        ? { left: 0, right: 0, top: 64, bottom: ui.panel.offsetHeight + 92 + foot }
        : {
            left: Math.min(ui.panel.offsetWidth + (flat ? 24 : 60), e.w * 0.45),
            right: flat ? 8 : 24,
            top: flat ? 58 : 72,
            bottom: (flat ? 70 : 84) + foot,
          };
  }
  function visit(p: Spot, push = true) {
    if (!ready) return;
    if (place === p) {
      layout();
      return;
    }
    leave();
    place = p;
    const s = stops[p],
      q = projects.find((x) => x.id === p);
    document.title = `${pages[p].name}, Shri Vansh`;
    ui.show(p, s.controls?.());
    document.documentElement.classList.add('toured');
    layout();
    e.free = false;
    e.look(SHOTS[p], 0.62);
    sound.whoosh();
    s.enter?.();
    if (push) history.pushState(null, '', '#' + pages[p].slug);
    $('h2', ui.panel).focus({ preventScroll: true });
    if (q?.wake && !woken.has(q.site!)) {
      woken.add(q.site!);
      wake(q.site!);
    }
    ui.say('', 0);
  }
  const woken = new Set<string>();
  function leave() {
    if (!place) return;
    stops[place].leave?.();
    if (place === 'nook') books.close();
    place = null;
  }
  function home(push = true) {
    if (!place) {
      document.documentElement.classList.remove('toured');
      return;
    }
    leave();
    ui.hide();
    layout();
    e.free = true;
    seen = e.time + 0.9;
    e.look(whole().shot, 0.72);
    sound.whoosh();
    document.title = TITLE;
    if (push) history.pushState(null, '', location.pathname);
  }
  const TITLE = document.title;
  addEventListener('popstate', () => {
    const p = Object.values(pages).find((x) => '#' + x.slug === location.hash);
    if (p) visit(p.id, false);
    else home(false);
  });
  addEventListener('resize', () => {
    layout();
    if (!place) e.look(whole().shot, 0.3);
  });
  $('[data-home]').addEventListener('click', (ev) => {
    ev.preventDefault();
    if (place) home();
    else document.documentElement.classList.remove('toured');
  });

  // ---------- Pointer ----------
  let hover: Hit | null = null,
    mx = -1,
    my = -1,
    moved = false,
    down: { x: number; y: number; hit: Hit | null; drag: Drag | null; far: boolean; yaw: number; pitch: number } | null = null,
    idle = 0,
    napping = false;
  const look = (x: number, y: number): Hit | null => {
      const h = w.pick(x, y);
      return h && { id: h.id, at: h.at, x, y };
    },
    stop = () => (place ? stops[place] : null);
  const label = (id: string) => {
    const to = leads(id);
    if (to && to !== place) return pages[to].short;
    if (id.startsWith('cat')) return 'The cat';
    if (id === 'ball') return 'Cricket ball';
    if (id === 'bat') return 'Cricket bat';
    if (/secret/.test(id)) return 'How to hire me';
    if (to) return '';
    return toy.find(id)?.name ?? '';
  };
  const alive = () => {
    idle = 0;
    if (napping) {
      napping = false;
      cat.down();
    }
  };
  canvas.addEventListener('pointermove', (ev) => {
    alive();
    mx = ev.clientX;
    my = ev.clientY;
    e.lookX = (mx / e.w) * 2 - 1;
    e.lookY = (my / e.h) * 2 - 1;
    if (!down) {
      moved = true;
      return;
    }
    if (!down.far && Math.hypot(mx - down.x, my - down.y) > (ev.pointerType === 'mouse' ? 5 : 9)) down.far = true;
    if (down.drag) down.drag.move(mx, my);
    else if (down.far) {
      e.held = true;
      e.yaw = clamp(down.yaw - ((mx - down.x) / e.w) * (place ? 1.5 : 2.2), place ? -0.6 : -0.75, place ? 0.6 : 0.6);
      e.pitch = clamp(down.pitch + ((my - down.y) / e.h) * 0.9, -0.4, 0.42);
    }
  });
  canvas.addEventListener('pointerdown', (ev) => {
    if (!ready || ev.button > 0 || down) return;
    alive();
    sound.wake();
    (document.activeElement as HTMLElement | null)?.blur?.();
    mx = ev.clientX;
    my = ev.clientY;
    const hit = look(mx, my);
    canvas.setPointerCapture(ev.pointerId);
    down = { x: mx, y: my, hit, drag: hit && (stop()?.grab?.(hit) ?? roll.grab(hit)), far: false, yaw: e.yaw, pitch: e.pitch };
  });
  const up = (ev: PointerEvent) => {
    const d = down;
    if (!d) return;
    down = null;
    e.held = false;
    d.drag?.end?.();
    if (ev.type === 'pointerup' && !d.far && d.hit) tap(d.hit);
    moved = true;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => {
    hover = null;
    mx = -1;
    ui.tag.classList.remove('on');
  });
  function tap(h: Hit) {
    if (win.cutKite(h)) {
      room.secret('kite');
      say('Woh kaata!', V(-4.9, 3.6, -0.7), 2200);
      return;
    }
    if (stop()?.tap?.(h) || cat.tap(h) || roll.tap(h) || books.tap(h)) return;
    const to = leads(h.id);
    if (to && to !== place) {
      visit(to);
      return;
    }
    const t = toy.find(h.id);
    if (t) {
      t.go(h);
      return;
    }
    if (/^(floor|rug|map_rug|table)$/.test(h.id) && cat.awake) {
      cat.walk(h.at);
      puffs.add('star', h.at.clone().setY(0.15), 1);
    }
  }
  let wheel = 0,
    rest = 0;
  addEventListener(
    'wheel',
    (ev) => {
      alive();
      if (!ready || document.querySelector('dialog[open]')) return;
      const p = (ev.target as Element).closest?.('.panel');
      if (p && p.scrollHeight > p.clientHeight + 4) return;
      if (rest > 0) {
        rest = Math.max(rest, 0.25);
        return;
      }
      wheel += ev.deltaY + ev.deltaX;
      if (Math.abs(wheel) > 70) {
        if (place || wheel > 0) ui.step(Math.sign(wheel));
        wheel = 0;
        rest = 0.95;
      }
    },
    { passive: true },
  );

  // ---------- Keys ----------
  const typed: string[] = [];
  addEventListener('keydown', (ev) => {
    alive();
    if (!ready || document.querySelector('dialog[open]')) return;
    const t = ev.target as HTMLElement,
      field = /^(INPUT|TEXTAREA)$/.test(t.tagName) && !t.classList.contains('away');
    typed.push(ev.key.length === 1 ? ev.key.toLowerCase() : ev.key);
    if (typed.length > CODE.length) typed.shift();
    if (typed.join() === CODE.join()) {
      room.secret('code');
      party();
    }
    if (ev.key === 'Escape') {
      if (field) t.blur();
      else home();
      return;
    }
    if (field) return;
    if (stop()?.key?.(ev)) {
      ev.preventDefault();
      return;
    }
    if ((ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') && !ev.altKey && !ev.metaKey) {
      ui.step(ev.key === 'ArrowRight' ? 1 : -1);
      ev.preventDefault();
    }
  });

  // ---------- Switches in the header ----------
  const drawSwitches = () => {
    const night = mood.hour > 18.8 || mood.hour < 5.5;
    ui.time.innerHTML = icon(night ? 'sun' : 'moon');
    ui.time.setAttribute('aria-label', night ? 'Make it day' : 'Make it night');
    ui.time.title = night ? 'Make it day' : 'Make it night';
    ui.sound.innerHTML = icon(sound.on ? 'sound' : 'quiet');
    ui.sound.setAttribute('aria-label', 'Sound');
    ui.sound.setAttribute('aria-pressed', String(sound.on));
    ui.sound.title = sound.on ? 'Sound is on' : 'Sound is off';
  };
  ui.time.onclick = () => {
    mood.set(mood.hour > 18.8 || mood.hour < 5.5 ? 15.5 : 21);
    sound.click();
    drawSwitches();
  };
  ui.sound.onclick = () => {
    sound.set(!sound.on);
    drawSwitches();
  };
  ui.count.onclick = () => secrets.open();
  drawSwitches();
  const sheets = [...page.sheets, $<HTMLDialogElement>('#secrets')];
  canvas.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    e.renderer.setAnimationLoop(null);
    page.lost('The graphics card gave up.');
  });

  // ---------- Every frame ----------
  let night = 0,
    tagWide = 0;
  e.each((dt, t) => {
    mood.step(dt, t);
    w.step();
    sound.home(dt, mood.dark, mood.wet);
    if (mood.party > 0) {
      mood.party = Math.max(0, mood.party - dt);
    }
    cat.step(dt, t);
    roll.step(dt);
    for (const [id, s] of Object.entries(stops)) s.step?.(dt, t, id === place);
    rest = Math.max(0, rest - dt);
    for (const [n, s] of hops) {
      const x = s.step(dt),
        g = w.groupIndex(n),
        o = w.things[n];
      if (g >= 0) w.scale(g, 1 + x * 0.35);
      else if (o) o.scale.set(1 - x * 0.35, 1 + x * 0.7, 1 - x * 0.35);
      if (s.still) {
        hops.delete(n);
        if (g >= 0) w.scale(g, 1);
        else o?.scale.setScalar(1);
      }
      e.shadows();
    }
    // What the pointer is on
    if (moved && !down && !coarse && mx >= 0 && ready) {
      moved = false;
      hover = look(mx, my);
      old.watch(hover?.id);
      const s = stop();
      s?.hover?.(hover, mx, my, 0, 0);
      const name = hover ? label(hover.id) : '';
      if (name !== ui.tag.textContent) {
        ui.tag.textContent = name;
        tagWide = ui.tag.offsetWidth;
      }
      ui.tag.classList.toggle('on', !!name);
      ui.tag.style.transform = `translate(${Math.min(mx + 16, e.w - tagWide - 8)}px,${my + 18}px)`;
      canvas.style.cursor = (hover && (s?.cursor?.(hover.id) || (name ? 'pointer' : ''))) || 'grab';
    }
    if (down) {
      ui.tag.classList.remove('on');
      if (!down.drag && down.far) canvas.style.cursor = 'grabbing';
    }
    // Labels and bubbles stay with their things
    const show = built && !place,
      solo = e.w >= 1000 ? -1 : calm ? 0 : Math.floor(Math.max(0, t - seen) / 1.9) % tour.length;
    for (const [i, id] of tour.entries()) {
      const el = ui.pin[id],
        wide = show && (solo < 0 ? t - seen > i * 0.07 : solo === i && t > seen);
      e.project((pinAt[id] ??= V(...PINS[id])), spot);
      el.classList.toggle('on', show && spot.ok);
      el.classList.toggle('wide', wide);
      if (show) el.style.transform = `translate(${spot.x.toFixed(1)}px,${Math.max(spot.y, isFlat(e.h) ? 66 : 0).toFixed(1)}px)`;
      if (solo === i) {
        const half = (el.lastElementChild as HTMLElement).offsetWidth / 2 + 10;
        el.style.setProperty('--x', `${(clamp(spot.x, half, e.w - half) - spot.x).toFixed(1)}px`);
      } else if (solo < 0) el.style.removeProperty('--x');
    }
    for (const b of [...bubbles]) {
      if (b.who === 'cat') b.at.lerp(top('cat'), Math.min(1, dt * 12));
      e.project(b.at, spot);
      const W = b.el.offsetWidth;
      b.el.style.transform = `translate(${clamp(spot.x - 18, 8, e.w - W - 8).toFixed(1)}px,${Math.max(70, spot.y - b.el.offsetHeight - 8).toFixed(1)}px)`;
      if (t > b.until) {
        b.el.classList.add('out');
        if (t > b.until + 0.3) {
          b.el.remove();
          bubbles.splice(bubbles.indexOf(b), 1);
        }
      }
    }
    // Nobody here? Then the keyboard belongs to the cat.
    idle += dt;
    if (ready && idle > 60 && !napping && place !== 'tv' && place !== 'note') {
      napping = true;
      cat.typing();
      setTimeout(() => napping && room.secret('idle'), calm ? 500 : 7500);
    }
    const n = mood.hour > 18.8 || mood.hour < 5.5 ? 1 : 0;
    if (n !== night) {
      night = n;
      drawSwitches();
    }
  });
  const pinAt = {} as Record<Place, THREE.Vector3>;

  // ---------- Go ----------
  e.resize();
  layout();
  e.look(whole().shot, 0.72, true);
  setInterval(() => {
    e.paused = sheets.some((s) => s.open) && !calm;
  }, 120);
  await pause();
  // The first step writes on every screen and page, while the graphics card is still busy.
  e.step(0.01);
  await w.finished;
  await e.warm();
  e.run();
  ready = true;
  // The labels come in once the live room has taken over from the still picture.
  setTimeout(
    () => {
      built = true;
      seen = e.time;
      if (!place) greet();
    },
    calm ? 0 : 500,
  );
  function greet() {
    ui.say(`Make yourself at home. ${coarse ? 'Tap' : 'Click'} anything.`, 5600);
  }
  Object.assign(room, { cat, roll, books, toy, stops, builder, win });
  if (import.meta.env.DEV) Object.assign(window, { room, DAY });
  return { visit };
}

/** Asks the browser to load a site ahead of time. Free servers sleep, so this also wakes them before you click. */
function wake(url: string) {
  if (HTMLScriptElement.supports?.('speculationrules')) {
    const s = document.createElement('script');
    s.type = 'speculationrules';
    s.textContent = JSON.stringify({ prefetch: [{ source: 'list', urls: [url], referrer_policy: 'no-referrer' }] });
    document.head.append(s);
  } else {
    const l = document.createElement('link');
    l.rel = 'prefetch';
    l.href = url;
    document.head.append(l);
  }
}
