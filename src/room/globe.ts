/** TripIntel: type a city, even badly, and the globe finds it. */
import * as THREE from 'three';
import { make } from '../ui';
import { cities, find, HOME, km, type City } from './cities';
import { calm, clamp, coarse, damp, degToRad, ease, V } from './engine';
import { Flat } from './flat';
import land from './land.js';
import { dot, paper, pen } from './papers';
import { cube, dress, probeAt, shadowOf, surface } from './surface';
import type { Room, Stop } from './types';

const W = 2048,
  H = 1024;
/** A see-through sheet to draw on. */
const sheet = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return pen(c, true);
};
const point = (c: { lon: number; lat: number }, r: number) => {
  const a = degToRad(90 - c.lat),
    b = degToRad(c.lon + 180);
  return V(-r * Math.sin(a) * Math.cos(b), r * Math.cos(a), r * Math.sin(a) * Math.sin(b));
};
export function globe(r: Room): Stop {
  const [x, y, z, R] = r.w.data.anchors.globe as [number, number, number, number],
    tilt = new THREE.Group(),
    ball = new THREE.Group(),
    light = cube(),
    lightAt = probeAt(r.w.data);
  tilt.position.set(x, y, z);
  tilt.rotation.order = 'YXZ';
  tilt.add(ball);
  r.w.root.add(tilt);
  r.w.things.globe = tilt;
  const map = paper(W, H, (g) => {
    // Soft things are painted on a sheet an eighth of the size. Made large again they are just as soft, and it takes a fraction of the time.
    const small = (paint: (g: CanvasRenderingContext2D) => void) => {
      const s = sheet(W / 8, H / 8);
      s.scale(1 / 8, 1 / 8);
      paint(s);
      return s.canvas;
    };
    const sea = small((s) => {
      s.fillStyle = '#f3d6a2';
      s.fillRect(0, 0, W, H);
      for (let i = 0; i < 500; i++)
        dot(s, Math.random() * W, Math.random() * H, 14 + Math.random() * 56, `rgba(190,120,60,${Math.random() * 0.07})`);
    });
    g.drawImage(sea, 0, 0, W, H);
    g.strokeStyle = 'rgba(140,60,40,.2)';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i < 24; i++) {
      g.moveTo((i * W) / 24, 0);
      g.lineTo((i * W) / 24, H);
    }
    for (let i = 1; i < 12; i++) {
      g.moveTo(0, (i * H) / 12);
      g.lineTo(W, (i * H) / 12);
    }
    g.stroke();
    // The land gets a sheet of its own. Colour then only sticks where there is land, which is far quicker than cutting along every coast.
    const l = sheet(W, H);
    l.beginPath();
    for (const p of land)
      for (const q of (Array.isArray(p[0]) ? p : [p]) as number[][]) {
        // Some land lies across the edge of the map. It is drawn in one piece, once at each edge.
        let turn = 0;
        const xs = q.flatMap((x, k) => {
          if (k % 2) return [];
          const step = x - (q[k - 2] ?? x);
          if (Math.abs(step) > 180) turn -= Math.sign(step) * 360;
          return x + turn;
        });
        const split = turn === 0 && xs.some((x) => Math.abs(x) > 180);
        for (const shift of split ? [-360, 0, 360] : [0]) {
          for (let k = 0; k < xs.length; k++) {
            const x = split ? xs[k]! + shift : q[k * 2]!;
            l[k ? 'lineTo' : 'moveTo'](((x + 180) / 360) * W, ((90 - q[k * 2 + 1]!) / 180) * H);
          }
          l.closePath();
        }
      }
    l.fillStyle = '#c4472e';
    l.fill('evenodd');
    const warmth = small((s) => {
      for (let i = 0; i < 150; i++) {
        const x = Math.random() * W,
          y = 90 + Math.random() * 800,
          r = 50 + Math.random() * 100,
          c = ['232,138,60', '122,31,43'][i % 2],
          glow = s.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, `rgba(${c},.28)`);
        glow.addColorStop(1, `rgba(${c},0)`);
        s.fillStyle = glow;
        s.fillRect(x - r, y - r, r * 2, r * 2);
      }
    });
    l.globalCompositeOperation = 'source-atop';
    l.drawImage(warmth, 0, 0, W, H);
    l.globalCompositeOperation = 'source-over';
    l.strokeStyle = '#8e2a20';
    l.lineWidth = 2.4;
    l.stroke();
    const shade = small((s) => {
      s.drawImage(l.canvas, 0, 0);
      s.globalCompositeOperation = 'source-in';
      s.fillStyle = 'rgba(120,40,20,.6)';
      s.fillRect(0, 0, W, H);
    });
    g.drawImage(shade, 0, 0, W, H);
    g.drawImage(l.canvas, 0, 0);
  });
  map.map.flipY = true;
  const skin = new THREE.Mesh(dress(new THREE.SphereGeometry(R, 72, 44)), surface({ picture: map.map, probe: light, rough: 0.34 }));
  skin.castShadow = true;
  skin.customDepthMaterial = shadowOf();
  skin.name = 'globe';
  ball.add(skin);
  r.w.addSolid('globe', skin);

  const PIN = new Flat({ color: '#fff6e0' }),
    INK = new Flat({ color: '#1f5a45' }),
    dotGeo = new THREE.SphereGeometry(0.017, 14, 10),
    home = new THREE.Mesh(dotGeo, PIN),
    there = new THREE.Mesh(dotGeo, new Flat({ color: '#ffcf6b' }));
  home.position.copy(point(HOME, R));
  there.visible = false;
  ball.add(home, there);
  const plane = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.08, 5).rotateX(Math.PI / 2), PIN);
  plane.visible = false;
  ball.add(plane);
  let route: THREE.Mesh | null = null,
    path: THREE.QuadraticBezierCurve3 | null = null,
    k = 0,
    spin = 0.22,
    angle = 3.6,
    lean = 0,
    leanTo = 0,
    goal: number | null = null,
    held = false,
    note: HTMLElement | null = null,
    idle = 0;
  tilt.rotation.x = degToRad(-23.4);

  function go(c: City) {
    if (route) {
      ball.remove(route);
      route.geometry.dispose();
    }
    const a = point(HOME, R),
      b = point(c, R),
      d = a.distanceTo(b),
      mid = a.clone().add(b);
    if (mid.length() < 0.05) mid.set(0, 1, 0);
    mid.setLength(R + d * 0.42 + 0.015);
    path = new THREE.QuadraticBezierCurve3(a, mid, b);
    route = new THREE.Mesh(new THREE.TubeGeometry(path, 64, 0.0085, 7), INK);
    route.geometry.setDrawRange(0, 0);
    ball.add(route);
    there.position.copy(b);
    there.visible = false;
    plane.visible = true;
    k = 0;
    // Turn so the middle of the trip faces the visitor.
    const m = mid.clone().normalize(),
      here = Math.atan2(m.x, m.z),
      eye = r.e.camera.position.clone().sub(tilt.position),
      want = Math.atan2(eye.x, eye.z) - here;
    goal = angle + Math.atan2(Math.sin(want - angle), Math.cos(want - angle));
    leanTo = clamp(Math.asin(m.y) - 0.42, -0.6, 0.75);
    idle = 9;
    const far = km(HOME, c),
      h = far / 830 + 0.55;
    if (note)
      note.textContent =
        c === HOME
          ? 'That is home.'
          : `${c.name} is ${String(Math.round(far / 10) * 10).replace(/(\d)(\d{3})$/, '$1,$2')} km away, about ${h < 1.5 ? 'an hour' : Math.round(h) + ' hours'}.`;
    r.sound.whoosh();
  }

  return {
    controls() {
      const el = make(
          `<form><label>City or airport code<input type="text" name="q" placeholder="Try BOM or tokoyo" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label><div class="found"></div><div class="row"><button class="btn hot">Fly there</button><button class="btn" type="button" data-any>Surprise me</button></div><p class="tip" role="status"></p></form>`,
        ) as HTMLFormElement,
        box = el.querySelector('input')!,
        found = el.querySelector<HTMLElement>('.found')!;
      note = el.querySelector('.tip');
      note!.textContent = coarse ? 'Drag the globe to spin it.' : 'Or drag the globe.';
      const suggest = () => {
        const list = find(box.value, 3);
        found.innerHTML = '';
        for (const c of list) {
          const b = make<HTMLButtonElement>('<button type="button" class="btn"></button>');
          b.textContent = `${c.name}, ${c.codes[0]}`;
          b.onclick = () => {
            box.value = c.name;
            found.innerHTML = '';
            go(c);
          };
          found.append(b);
        }
      };
      box.oninput = suggest;
      box.onfocus = () => box.select();
      el.onsubmit = (e) => {
        e.preventDefault();
        const c = find(box.value, 1)[0];
        found.innerHTML = '';
        if (c) {
          box.value = c.name;
          go(c);
        } else note!.textContent = box.value.trim() ? `No match for “${box.value.trim()}”. Try a big city.` : 'Type a city first.';
      };
      el.querySelector<HTMLElement>('[data-any]')!.onclick = () => {
        const c = cities[1 + Math.floor(Math.random() * (cities.length - 1))]!;
        box.value = c.name;
        found.innerHTML = '';
        go(c);
      };
      return el;
    },
    enter() {
      if (!route && !calm)
        setTimeout(() => {
          if (r.at() === 'trip' && !route) go(find('tokoyo')[0]!);
        }, 1100);
    },
    grab(h) {
      if (!/globe/.test(h.id)) return null;
      held = true;
      goal = null;
      let px = h.x,
        py = h.y;
      const slow = 3.4 / r.e.h;
      return {
        move(nx, ny) {
          const dx = nx - px,
            dy = ny - py;
          px = nx;
          py = ny;
          angle += dx * slow * 1.4;
          spin = dx * slow * 60;
          leanTo = lean = clamp(lean + dy * slow, -0.75, 0.8);
          idle = 4;
        },
        end() {
          held = false;
        },
      };
    },
    tap(h) {
      if (!/globe/.test(h.id)) return false;
      spin += 5;
      goal = null;
      r.sound.whoosh();
      return true;
    },
    cursor: (id) => (/globe/.test(id) ? 'grab' : ''),
    step(dt, t, here) {
      lightAt(tilt.position, light.value);
      PIN.color.set('#fff6e0').multiplyScalar(0.45 + 0.55 * (1 - r.mood.dark));
      INK.color.set('#1f5a45').multiplyScalar(0.5 + 0.5 * (1 - r.mood.dark));
      if (goal !== null) {
        angle += (goal - angle) * ease(dt, calm ? 60 : 2.6);
        if (Math.abs(goal - angle) < 0.002) goal = null;
        spin = 0;
      } else if (!held) {
        idle -= dt;
        spin = damp(spin, calm || (here && idle > 0) ? 0 : 0.16, 1.3, dt);
        angle += spin * dt;
      }
      if (!here) leanTo = damp(leanTo, 0, 1, dt);
      lean = damp(lean, leanTo, 4, dt);
      ball.rotation.y = angle;
      tilt.rotation.x = degToRad(-23.4) + lean;
      if (path && route) {
        k = calm ? 1 : Math.min(1, k + dt / 1.9);
        const e = k * k * (3 - 2 * k),
          n = route.geometry.index!.count;
        route.geometry.setDrawRange(0, Math.floor((n * e) / 42) * 42);
        path.getPoint(e, plane.position);
        plane.lookAt(ball.localToWorld(path.getPoint(Math.min(1, e + 0.02))));
        plane.visible = k < 1;
        there.visible = k >= 1;
        there.scale.setScalar(1 + 0.25 * Math.sin(t * 4) * (calm ? 0 : 1));
      }
    },
  };
}
