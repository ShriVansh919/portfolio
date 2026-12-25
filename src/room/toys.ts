/** Everything else you can poke. A name for the label, and what happens. */
import * as THREE from 'three';
import type { Cat } from './cat';
import { calm, damp, V } from './engine';
import { Facing } from './flat';
import { on } from './mood';
import { air } from './surface';
import type { Hit, Room } from './types';

export interface Toy {
  name: string;
  match: RegExp;
  go(h: Hit): void;
}
const pick = <T>(list: readonly T[], n: number) => list[n % list.length]!;

export function toys(r: Room, cat: Cat, party: () => void) {
  const { things } = r.w,
    count: Record<string, number> = {},
    nth = (k: string) => (count[k] = (count[k] ?? -1) + 1);
  const talk =
    (k: string, ...lines: string[]) =>
    (h: Hit) => {
      r.bounce(h.id);
      r.sound.pop();
      r.say(pick(lines, nth(k)), h.id);
    };
  let chair = 0,
    spin = 0,
    fan = 1,
    blades = 6,
    turned = 0,
    storm = 0,
    gust = 0,
    sips = 0,
    empty = 0,
    neon = 0,
    neonAt = 0;
  const seat = things.chair!,
    seatTurn = seat.quaternion.clone(),
    head = things.fan_head!,
    wings = things.fan_blades!,
    headTurn = head.quaternion.clone(),
    glass = things.chai!,
    glassAt = glass.position.clone();

  const steam = new Facing(1, { kind: 'steam', color: '#fff2db', glass: true, settle: false });
  steam.put(0, glassAt.clone().add(V(0, 0.52, 0)), 0.34, 0.62);
  steam.renderOrder = 6;
  r.w.root.add(steam);

  const list: Toy[] = [
    {
      name: 'Rubber duck',
      match: /^duck$/,
      go() {
        const n = nth('duck');
        r.bounce('duck', 1.6);
        r.sound.squeak();
        r.say(
          pick(
            [
              'Quack. Tell me the bug.',
              'Have you read the error?',
              'Turn it off and on again.',
              'Explain it to me slowly.',
              'It is always the cache.',
            ],
            n,
          ),
          'duck',
          2200,
        );
        if (n >= 2) r.secret('duck');
      },
    },
    {
      name: 'Chai',
      match: /^chai$/,
      go() {
        if (empty > 0) {
          r.say('Empty. Someone put the kettle on.', 'chai');
          return;
        }
        sips++;
        r.sound.sip();
        r.say(pick(['Just right.', 'Ginger and cardamom.', 'One more.', 'All gone.'], sips - 1), 'chai', 1700);
        r.e.play(
          1,
          (k) => {
            const u = Math.sin(k * Math.PI);
            glass.position.copy(glassAt).add(V(0, u * 0.42, u * 0.3));
            glass.rotation.set(u * 0.75, 0, 0);
            r.e.shadows();
          },
          () => {
            if (sips >= 4) {
              empty = 30;
              r.secret('chai');
              r.e.play(0.6, (k) => {
                glass.rotation.z = Math.PI * k;
                glass.position.y = glassAt.y + 0.225 * k + Math.sin(k * Math.PI) * 0.4;
                r.e.shadows();
              });
            }
          },
        );
      },
    },
    {
      name: 'Lamp',
      match: /^(lamp|lamp_head|glow_lamp|stool|glow_shade)$/,
      go() {
        on.lamp = on.lamp ? 0 : 1;
        r.sound.click();
      },
    },
    {
      name: 'Neon sign',
      match: /^neon_ship$/,
      go() {
        const now = performance.now();
        neon = now - neonAt < 1600 ? neon + 1 : 1;
        neonAt = now;
        on.neon = on.neon ? 0 : 1;
        r.sound.click();
        if (neon >= 5) {
          neon = 0;
          on.neon = 1;
          r.secret('code');
          party();
        }
      },
    },
    {
      name: 'Fan',
      match: /^fan/,
      go() {
        fan = (fan + 1) % 5;
        r.sound.click();
        r.say(['Off.', 'Gentle.', 'Breezy.', 'Windy.', 'Too much!'][fan]!, 'fan_head', 1500);
        if (fan === 4) {
          storm = 5;
          r.secret('storm');
          r.puff('paper', V(-0.6, 1.2, 0.4), 22);
        }
      },
    },
    {
      name: 'Chair',
      match: /^chair$/,
      go() {
        spin += spin > 0 ? 9 : 11;
        r.sound.whoosh();
        if (nth('chair') === 3) r.say('I get my best ideas like this.', 'chair');
      },
    },
    {
      name: 'Books',
      match: /^(bookcase|books|map_spines)$/,
      go: talk('books', 'Every title is a true story.', 'One of these is not like the others.', 'Try the bright orange one.'),
    },
    { name: 'Samosas', match: /^samosas$/, go: talk('samosa', 'Take one.', 'Take two. I will not tell.', 'Now leave me one.') },
    {
      name: 'Plant',
      match: /^(plant|planter)$/,
      go(h) {
        gust = 1;
        r.sound.whoosh();
        if (h.id === 'planter') r.bounce(h.id);
        r.say(pick(['Still alive!', 'She likes the morning sun.', 'Talk to her. It helps.'], nth('plant')), h.id);
      },
    },
    {
      name: 'Bed',
      match: /^(daybed|quilt|throw)$/,
      go: talk('bed', 'Five more minutes.', 'Commit first, then sleep.', 'Winter in Kanpur needs a proper quilt.'),
    },
    { name: 'Slippers', match: /^slippers$/, go: talk('slippers', 'Shoes off, please.', 'In the wrong hands these can fly.') },
    {
      name: 'Fairy lights',
      match: /^fairy/,
      go() {
        on.strings = on.strings ? 0 : 1;
        r.sound.click();
      },
    },
  ];

  r.e.each((dt, t) => {
    // Chair
    if (spin > 0.01) {
      spin = damp(spin, 0, 0.85, dt);
      chair += spin * dt;
      seat.quaternion.setFromAxisAngle(UP, calm ? 0 : chair).multiply(seatTurn);
      r.e.shadows();
    }
    // Fan: it looks around, and the whole room feels it
    if (storm > 0 && (storm -= dt) <= 0) fan = 1;
    blades = damp(blades, [0, 6, 13, 22, 40][fan]!, 1.6, dt);
    turned += calm ? 0 : blades * dt;
    Q.setFromAxisAngle(UP, calm ? 0 : Math.sin(t * 0.42) * 0.5 * Math.min(1, blades / 6));
    head.quaternion.copy(Q).multiply(headTurn);
    wings.quaternion.copy(head.quaternion).multiply(Q.setFromAxisAngle(OUT, -turned));
    gust = damp(gust, 0, 1.1, dt);
    air.uWind.value = calm ? 0 : 0.7 + blades * 0.055 + gust * 3 + r.mood.wet * 0.7;
    air.uTime.value = calm ? 3 : t;
    r.sound.loop('fan', blades > 8 ? (blades - 6) / 34 : 0);
    if (empty > 0 && (empty -= dt) <= 0) {
      sips = 0;
      glass.position.copy(glassAt);
      glass.rotation.set(0, 0, 0);
      r.bounce('chai');
      r.e.shadows();
    }
    const s = steam.material,
      gone = glass.scale.x < 0.6;
    s.alpha = damp(s.alpha, empty > 0 || calm || gone ? 0 : 0.6, gone ? 12 : 2, dt);
    if (r.sound.radio && !calm && (count.beat = (count.beat ?? 0) - dt) < 0) {
      count.beat = 0.8;
      r.puff('note', V(2.15, 3.1, -3.1), 1);
    }
  });
  return { list, find: (id: string) => list.find((q) => q.match.test(id)) ?? null };
}
const UP = V(0, 1, 0),
  OUT = V(0, 0, 1),
  Q = new THREE.Quaternion();
