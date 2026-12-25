/** SkyCast: the time and the weather belong to you. */
import { make } from '../ui';
import { clamp } from './engine';
import type { Room, Stop } from './types';

export const spell = (h: number) => {
  const m = Math.round(h * 60) % 1440,
    H = Math.floor(m / 60);
  return `${H % 12 || 12}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`;
};
const WORDS: [number, string][] = [
  [0, 'clear sky'],
  [3, 'some clouds'],
  [48, 'fog'],
  [57, 'light rain'],
  [67, 'rain'],
  [77, 'snow'],
  [82, 'showers'],
  [99, 'a thunderstorm'],
];

export function weather(r: Room, windows: { swing(open?: boolean): void }): Stop {
  let slider: HTMLInputElement | null = null,
    clock: HTMLElement | null = null,
    tip: HTMLElement | null = null,
    buttons: HTMLButtonElement[] = [],
    next = 9;
  const show = () => {
    if (!slider || !clock) return;
    clock.textContent = spell(r.mood.hour);
    slider.value = String(r.mood.hour);
    slider.setAttribute('aria-valuetext', spell(r.mood.hour));
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.sky === r.mood.weather));
  };
  const storm = () => {
    r.mood.flash = 1;
    r.sound.thunder();
    next = 7 + Math.random() * 9;
  };

  async function now() {
    tip!.textContent = 'Looking outside.';
    try {
      const a = await fetch(
        'https://api.open-meteo.com/v1/forecast?latitude=26.45&longitude=80.33&current=temperature_2m,weather_code&timezone=Asia%2FKolkata',
      );
      if (!a.ok) throw 0;
      const { current } = (await a.json()) as { current: { time: string; temperature_2m: number; weather_code: number } },
        [h, m] = current.time.slice(11).split(':').map(Number),
        code = current.weather_code;
      r.mood.set(h! + m! / 60, code > 50 ? 'rain' : 'clear');
      show();
      tip!.textContent = `Kanpur now: ${Math.round(current.temperature_2m)}° and ${WORDS.find(([c]) => code <= c)![1]}.`;
    } catch {
      tip!.textContent = 'The weather service did not answer. Try again in a moment.';
    }
  }

  return {
    controls() {
      const el = make(
        `<div><label><span class="clock"></span><input type="range" min="0" max="24" step="0.1" aria-label="Time of day"></label><div class="row"><button class="btn" data-sky="clear">Clear</button><button class="btn" data-sky="rain">Rain</button><button class="btn" data-now>Kanpur now</button></div><p class="tip" role="status">Slide the day, or drag across the window.</p></div>`,
      );
      slider = el.querySelector('input')!;
      clock = el.querySelector('.clock')!;
      tip = el.querySelector('.tip')!;
      buttons = [...el.querySelectorAll<HTMLButtonElement>('[data-sky]')];
      slider.oninput = () => {
        r.mood.set(+slider!.value);
        clock!.textContent = spell(r.mood.hour);
        slider!.setAttribute('aria-valuetext', spell(r.mood.hour));
      };
      for (const b of buttons)
        b.onclick = () => {
          r.mood.set(r.mood.hour, b.dataset.sky as 'clear' | 'rain');
          show();
          r.sound.tap();
        };
      el.querySelector<HTMLElement>('[data-now]')!.onclick = () => void now();
      show();
      return el;
    },
    leave() {
      slider = clock = tip = null;
      buttons = [];
    },
    grab(h) {
      if (!/view|window|glass|curtain/.test(h.id)) return null;
      let px = h.x,
        hour = r.mood.hour;
      return {
        move(x) {
          hour = clamp(hour + ((x - px) / r.e.w) * 16, 0, 23.99);
          px = x;
          r.mood.set(hour);
          show();
        },
      };
    },
    tap(h) {
      if (!/view|window|sash|glass/.test(h.id)) return false;
      if (r.mood.weather === 'rain') storm();
      else windows.swing();
      return true;
    },
    cursor: (id) => (/view|window|glass/.test(id) ? 'ew-resize' : ''),
    step(dt) {
      if (slider && Math.abs(+slider.value - r.mood.hour) > 0.06) show();
      if (r.mood.weather === 'rain' && r.mood.wet > 0.8 && (next -= dt) < 0) storm();
      r.sound.loop('rain', r.mood.wet);
    },
  };
}
