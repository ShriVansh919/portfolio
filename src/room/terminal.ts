/** About me: a computer you can really type on. */
import { me, next, projects } from '../content';
import { $, make } from '../ui';
import { calm, coarse, V } from './engine';
import { on } from './mood';
import { dot, MONO, paper, pill, SANS } from './papers';
import { Flat } from './flat';
import { parts } from './surface';
import type { Room, Stop } from './types';

const W = 1280,
  H = 720,
  // Written out, because the browser's own names take a whole language library with them.
  DAYS = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' '),
  MONTHS = 'January February March April May June July August September October November December'.split(' ');
export function terminal(r: Room, extra: { wipe(): void; disco(): void; game(): void }) {
  const screen = paper(W, H),
    g = screen.g,
    keys = r.w.data.anchors.keys,
    all = [...projects, ...next];
  const mesh = r.w.meshes.map_screen!;
  mesh.material = new Flat({ map: screen.map, settle: false });
  let line = '',
    log = ['Hi, I am Shri Vansh. Welcome to my room.', 'Make yourself at home.', 'Type help and press Enter.'],
    past: string[] = [],
    back = 0,
    due = 0,
    noise = -1,
    stuck = false;

  const answer: Record<string, (rest: string) => string | string[] | void> = {
    help: () => [
      'about  skills  ls  open <name>',
      'resume  email  light  rain  day  night',
      'cat  duck  game  music  secrets  clear',
      'And a few I am not telling you about.',
    ],
    ls: () => all.map((p) => `${p.name.padEnd(14)}${p.kind}`),
    about: () => ['Third-year computer science student', 'at GLA University, from Kanpur.', 'I learn by building the whole thing.'],
    skills: () => [me.skills + '.', 'Next up: ' + me.learning + '.'],
    email: () => me.email,
    resume: () => {
      setTimeout(r.openResume, 350);
      return 'One page, coming up.';
    },
    secrets: () => {
      setTimeout(r.openSecrets, 350);
      return 'You are looking for trouble. Good.';
    },
    light: () => {
      on.lamp = on.lamp ? 0 : 1;
      r.sound.click();
      return on.lamp ? 'Lamp on.' : 'Lamp off.';
    },
    rain: () => {
      const wet = r.mood.weather === 'rain';
      r.mood.set(r.mood.hour, wet ? 'clear' : 'rain');
      return wet ? 'The rain has stopped.' : 'Good thing the window is shut.';
    },
    day: () => {
      r.mood.set(13);
      return 'Good morning.';
    },
    night: () => {
      r.mood.set(21.5);
      return 'Good night.';
    },
    cat: () => {
      r.sound.meow();
      return ['  /\\_/\\', ' ( o.o )  Meow.', '  > ^ <'];
    },
    duck: () => {
      r.sound.squeak();
      return 'Quack. Have you tried reading the error?';
    },
    music: () => {
      r.sound.radio || (r.sound.on = true);
      r.sound.tune(!r.sound.radio);
      return r.sound.radio ? 'Radio on.' : 'Radio off.';
    },
    game: () => {
      setTimeout(extra.game, 400);
      return 'Player one, ready.';
    },
    whoami: () => 'guest. But you can stay.',
    pwd: () => '/home/vansh/room',
    date: () => new Date().toLocaleString('en-IN'),
    echo: (s) => s || ' ',
    neofetch: () => [
      '        /\\        vansh@room',
      '       /  \\       OS   CachyOS',
      '      / /\\ \\      WM   Hyprland',
      '     / ____ \\     Terminal first,',
      '    /_/    \\_\\    mouse second.',
    ],
    git: (s) => (s.startsWith('push') ? 'On a Friday? Bold.' : 'git commit -m "ship it"'),
    vim: () => {
      stuck = true;
      return ['You are in vim now.', 'Good luck getting out.'];
    },
    exit: () => {
      setTimeout(r.home, 300);
      return 'Bye!';
    },
    hello: () => 'Hello, you.',
    hi: () => 'Hi, you.',
    chai: () => 'It is on the desk. Help yourself.',
    disco: () => {
      extra.disco();
      return 'Lights!';
    },
    sudo: (s) => {
      if (/hire/.test(s)) {
        r.secret('hire');
        setTimeout(() => r.visit('mail'), 1900);
        return ['Access granted.', 'Best decision you will make today.'];
      }
      if (/rm/.test(s)) return answer.rm!(s);
      if (/sandwich/.test(s)) return 'Okay. Samosa instead?';
      return 'Nice try. Hint: sudo hire vansh';
    },
    rm: (s) => {
      if (!/-\w*r/.test(s)) return 'Remove what? Be brave.';
      setTimeout(extra.wipe, 900);
      return ['Deleting everything.', 'You asked for it.'];
    },
  };
  function run(text: string) {
    const raw = text.trim(),
      [cmd = '', ...rest] = raw.toLowerCase().split(/\s+/);
    log.push('> ' + text);
    back = 0;
    if (!raw) return paint();
    past.push(raw);
    if (stuck) {
      if (/^:?(q|wq|x)!?$/.test(raw)) {
        stuck = false;
        log.push('You got out. Respect.');
      } else log.push('~');
      return paint();
    }
    if (cmd === 'clear') {
      log = [];
      return paint();
    }
    if (cmd === 'open' || cmd === 'cd') {
      const want = rest.join('').replace(/\W/g, ''),
        p = want && all.find((q) => q.name.toLowerCase().replace(/\s/g, '').startsWith(want));
      if (p) {
        log.push(`Opening ${p.name}.`);
        const { id, site, code } = p;
        if (id) setTimeout(() => r.visit(id), 500);
        else window.open(site ?? code, '_blank', 'noopener');
      } else log.push('Try: open tripintel');
      return paint();
    }
    const f = Object.hasOwn(answer, cmd) ? answer[cmd] : undefined,
      out = f ? f(rest.join(' ')) : `I do not know "${cmd}". Type help.`;
    if (out) log.push(...[out].flat());
    paint();
  }
  const enter = () => {
    const t = line;
    line = '';
    run(t);
  };

  function paint() {
    g.fillStyle = '#2a0d1c';
    g.fillRect(0, 0, W, H);
    pill(g, 16, 16, 830, 688, 20, '#170812');
    g.strokeStyle = '#ff8a4c';
    g.lineWidth = 4;
    g.stroke();
    pill(g, 864, 16, 400, 330, 20, '#170812');
    pill(g, 864, 364, 400, 340, 20, '#ff8a4c');
    g.font = `500 31px ${MONO}`;
    g.textBaseline = 'top';
    const rows = log
      .flatMap((l) => {
        const out: string[] = [];
        let s = l;
        while (s.length > 42) {
          let k = s.lastIndexOf(' ', 42);
          if (k < 20) k = 42;
          out.push(s.slice(0, k));
          s = s.slice(k).trimStart();
        }
        out.push(s);
        return out;
      })
      .slice(-14);
    rows.forEach((l, i) => {
      g.fillStyle = l.startsWith('>') ? '#ffc98a' : '#fbead0';
      g.fillText(l, 46, 44 + i * 43);
    });
    const y = 44 + rows.length * 43;
    g.fillStyle = '#ff8a4c';
    g.fillText('>', 46, y);
    g.fillStyle = '#fff';
    g.fillText(line, 84, y, 720);
    noise = -1;
    screen.map.needsUpdate = true;
  }
  function live(t: number) {
    const rowsNow = Math.min(
        14,
        log.reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 42)), 0),
      ),
      y = 44 + rowsNow * 43;
    g.font = `500 31px ${MONO}`;
    g.textBaseline = 'top';
    const x = 88 + Math.min(720, g.measureText(line).width);
    g.fillStyle = t % 1 < 0.55 || calm ? '#ff8a4c' : '#170812';
    g.fillRect(x, y, 16, 33);
    pill(g, 872, 24, 384, 314, 14, '#170812');
    const loud = r.sound.radio ? 1.25 : 0.8;
    for (let i = 0; i < 15; i++) {
      const h = 24 + 118 * loud * (1 + Math.sin(t * (1.5 + (i % 5) * 0.4) + i * 1.3));
      pill(g, 892 + i * 23.4, 320 - h, 15, h, 7, ['#ff8a4c', '#ffc98a', '#c2305a'][i % 3]);
    }
    const d = new Date(),
      key = d.getMinutes();
    if (key !== noise) {
      noise = key;
      pill(g, 864, 364, 400, 340, 20, '#ff8a4c');
      g.fillStyle = '#2a0d1c';
      g.textBaseline = 'alphabetic';
      g.font = `700 148px ${SANS}`;
      g.letterSpacing = '-6px';
      g.fillText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, 890, 540, 350);
      g.letterSpacing = '0px';
      g.font = `600 36px ${SANS}`;
      g.fillText(DAYS[d.getDay()]!, 894, 610, 340);
      g.fillText(`${d.getDate()} ${MONTHS[d.getMonth()]}`, 894, 656, 340);
    }
    screen.map.needsUpdate = true;
  }
  paint();

  const typed = make<HTMLInputElement>(
    '<input class="away" aria-label="Terminal" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" tabindex="-1">',
  );
  document.body.append(typed);
  typed.addEventListener('input', () => {
    line = (line + typed.value).slice(0, 38);
    typed.value = '';
    r.sound.key();
    paint();
  });
  const down = new Map<number, number>(),
    depth = new Float32Array(keys.length);
  let mx = 0,
    my = 0;
  const mouse = r.w.things.mouse!,
    home = mouse.position.clone();
  addEventListener('keydown', (e) => {
    const i = keys.indexOf(e.code);
    if (i >= 0) down.set(i, 1);
  });
  addEventListener('keyup', (e) => {
    const i = keys.indexOf(e.code);
    if (i >= 0) down.set(i, 0);
  });

  const stop: Stop = {
    controls() {
      const el = make(
        `<div><p class="tip">${coarse ? 'Tap the screen to type, or try:' : 'Just start typing, or try:'}</p><div class="row">${['help', 'skills', 'neofetch', 'cat'].map((c) => `<button class="btn">${c}</button>`).join('')}</div></div>`,
      );
      el.onclick = (e) => {
        const b = (e.target as Element).closest('button');
        if (b) {
          r.sound.key();
          run(b.textContent!);
        }
      };
      return el;
    },
    leave() {
      typed.blur();
    },
    tap(h) {
      if (/screen|monitor|key/.test(h.id)) {
        if (coarse) typed.focus({ preventScroll: true });
        r.sound.key();
        return true;
      }
      return false;
    },
    key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const free = document.activeElement !== typed;
      if (e.key === 'Enter') {
        if (free && document.activeElement?.closest('button,a')) return false;
        enter();
      } else if (e.key === 'Backspace') {
        line = line.slice(0, -1);
        paint();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        back = Math.min(past.length, Math.max(0, back + (e.key === 'ArrowUp' ? 1 : -1)));
        line = back ? past[past.length - back]! : '';
        paint();
      } else if (e.key.length === 1 && free) {
        if (e.key === ' ' && document.activeElement?.closest('button,a')) return false;
        line = (line + e.key).slice(0, 38);
        paint();
      } else return false;
      r.sound.key();
      return true;
    },
    step(dt, t, here) {
      for (const [i, to] of down) {
        let v = depth[i]! + (to - depth[i]!) * Math.min(1, dt * 34);
        if (!to && v < 0.01) {
          v = 0;
          down.delete(i);
        }
        parts.press(i, (depth[i] = v));
      }
      if ((due -= dt) < 0) {
        due = here ? 0.05 : 0.6; // From across the room nobody can tell, and sending a picture to the graphics card costs time.
        live(t);
      }
      mx += (r.e.lookX - mx) * Math.min(1, dt * 9);
      my += (r.e.lookY - my) * Math.min(1, dt * 9);
      mouse.position.set(home.x + mx * 0.12, home.y, home.z + my * 0.08);
    },
  };
  /** Lets the cat type. */
  const paws = (code: string, ch: string) => {
    const i = keys.indexOf(code);
    if (i >= 0) {
      down.set(i, 1);
      setTimeout(() => down.set(i, 0), 90);
    }
    line = (line + ch).slice(-38);
    paint();
    r.sound.key();
  };
  return {
    stop,
    paws,
    print: (...s: string[]) => {
      log.push(...s);
      line = '';
      paint();
    },
    at: V(2.13, 1.6, -2.4),
  };
}
export { dot, $ };
