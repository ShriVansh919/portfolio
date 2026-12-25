/** Things to find. The hint is what people see until they have found it. */
import { me } from './content';
import { keep } from './env';
import { $, make, sheet } from './ui';

export const SECRETS = {
  pet: ['You petted the cat', 'Someone on the rug likes attention.'],
  duck: ['You asked the duck three times', 'The duck knows things. Keep asking.'],
  chai: ['You finished the chai', 'Do not let the chai get cold.'],
  kite: ['Woh kaata! You cut a kite', 'Look for a kite in the window.'],
  six: ['You hit a six', 'A bat is leaning on the wall. What could go wrong?'],
  storm: ['You ran the fan too fast', 'The fan goes higher than it should.'],
  book: ['You found the hidden door', 'One book does not belong on the shelf.'],
  run: ['You scored 10 in Cat Run', 'There is a game on the TV.'],
  hire: ['You used sudo for good', 'The terminal takes orders. Try sudo.'],
  wipe: ['You deleted the room', 'There is one command you should never run.'],
  code: ['You know the old code', 'Up, up, down, down. Or tap the neon sign five times.'],
  snake: ['You caught it moving', 'One thing in here only moves when you look away.'],
  idle: ['You did nothing for a minute', 'Do nothing for a minute and see who takes over.'],
} as const satisfies Record<string, readonly [string, string]>;
export type SecretId = keyof typeof SECRETS;
const ids = Object.keys(SECRETS) as SecretId[];

export class Secrets {
  found = new Set(keep.get<SecretId[]>('secrets', []).filter((s) => s in SECRETS));
  private view = sheet('secrets', 'Secrets', '<h2>Secrets</h2><p></p><ul></ul><div class="acts"></div>');
  constructor(
    private counter: HTMLElement,
    private cheer: (all: boolean, id: SecretId) => void,
  ) {
    this.draw();
  }
  private draw() {
    const n = this.found.size,
      all = n === ids.length,
      el = this.view.el;
    this.counter.innerHTML = `<b>${n}/${ids.length}</b><span>secrets</span>`;
    this.counter.setAttribute('aria-label', `Secrets, ${n} of ${ids.length} found`);
    $('.body > p', el).textContent = all
      ? 'All of them. You are officially a friend of this room.'
      : n
        ? `${n} found, ${ids.length - n} to go.`
        : `There are ${ids.length} hidden in the room. These hints may help.`;
    $('ul', el).replaceChildren(
      ...ids.map((id) => {
        const got = this.found.has(id),
          li = make(`<li class="${got ? 'got' : ''}"><span></span></li>`);
        $('span', li).textContent = SECRETS[id][got ? 0 : 1];
        return li;
      }),
    );
    $('.acts', el).innerHTML = all
      ? `<a class="btn main" href="mailto:${me.email}?subject=${encodeURIComponent(`I found all ${ids.length} secrets`)}">Tell me about it</a>`
      : '';
  }
  open() {
    this.draw();
    this.view.open();
  }
  /** True the first time. */
  find(id: SecretId) {
    if (this.found.has(id)) return false;
    this.found.add(id);
    keep.set('secrets', [...this.found]);
    this.draw();
    this.cheer(this.found.size === ids.length, id);
    return true;
  }
}
