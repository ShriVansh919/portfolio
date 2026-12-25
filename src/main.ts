/** Starts everything. The page works on its own; the room is added on top of it. */
import type { Place, Spot } from './content';
import { me, tour } from './content';
import { address, download } from './files';
import { covers, isTall, whole } from './frame';
import { resumeHTML } from './resume';
import { $, make, pages, sheet } from './ui';

const root = document.documentElement,
  resumeSheet = sheet(
    'resume-sheet',
    'Resume',
    make(`<div class="resume">${resumeHTML(2)}</div>`),
    `<a class="btn main" href="${me.pdf}" download>Download PDF</a>`,
  );
const canvas = $<HTMLCanvasElement>('#world');
/** Starts the graphics card right away, which takes it a moment. The room draws with the same one later. */
const can3D = () => {
  try {
    return !!canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return false;
  }
};
let go: ((p: Spot) => void) | null = null;
const openers: Record<string, () => void> = { resume: () => resumeSheet.open() };

// Links that open a sheet, or walk to a place once there is a room. Without either they are plain links.
document.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  const a = (e.target as Element).closest<HTMLElement>('[data-open],[data-go]');
  if (!a) return;
  const open = openers[a.dataset.open ?? ''];
  if (open) {
    e.preventDefault();
    open();
  } else if (a.dataset.go && go) {
    e.preventDefault();
    go(a.dataset.go as Place);
  }
});

if (can3D()) {
  const work = $('#work'),
    workSheet = sheet('work-sheet', 'All work', work, '');
  openers.work = () => workSheet.open();
  root.classList.add('three');
  const start = $<HTMLButtonElement>('#start');
  start.hidden = false;
  start.innerHTML = '<i></i><span>Opening the room</span>';
  start.setAttribute('aria-busy', 'true');
  let asked = false;
  start.onclick = () => {
    asked = true;
  };
  /** Back to the plain page if the room cannot load. */
  const plain = (why: unknown) => {
    console.warn('The room could not open.', why);
    root.classList.remove('three', 'ready', 'toured', 'dim');
    root.removeAttribute('style');
    document.body.classList.remove('visiting');
    still.remove();
    leaveStill();
    start.hidden = true;
    $('.switches').hidden = true;
    go = null;
    for (const el of document.querySelectorAll('.pins,.tag,.bubbles,.panel,.bar,.hint,.toasts')) el.remove();
    if (workSheet.el.open) workSheet.el.close();
    delete openers.work;
    $('main').append(work);
  };
  const small =
    matchMedia('(max-width: 820px), (pointer: coarse)').matches ||
    !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  /** A picture of the room, exactly where the live room is going to be, so there is something to see at once. */
  const still = $<HTMLImageElement>('#still'),
    placeStill = () => {
      const box = covers(whole().box),
        src = address(isTall(innerWidth, innerHeight) ? 'still-tall.webp' : 'still.webp');
      if (!still.src.endsWith(src)) still.src = src;
      still.style.cssText = `left: ${box.x}px; top: ${box.y}px; width: ${box.w}px; height: ${box.h}px`;
    };
  // The room takes the space that the welcome text leaves. That text changes its size once more when the typeface arrives.
  const words = new ResizeObserver(placeStill),
    leaveStill = () => {
      words.disconnect();
      removeEventListener('resize', placeStill);
    };
  // Straight to one place, or the plain page: then the whole room is not what comes next.
  if (!Object.values(pages).some((p) => '#' + p.slug === location.hash)) {
    placeStill();
    addEventListener('resize', placeStill);
    for (const line of $('.hello').children) words.observe(line);
    still.hidden = false;
  }
  const files = download(small);
  import('./room')
    .then(({ openRoom }) =>
      openRoom(canvas, files, (k) => start.style.setProperty('--p', String(k)), {
        openResume: () => resumeSheet.open(),
        sheets: [resumeSheet.el, workSheet.el],
        lost: plain,
      }),
    )
    .then((room) => {
      go = room.visit;
      root.classList.add('ready');
      leaveStill();
      setTimeout(() => still.remove(), 900);
      start.removeAttribute('aria-busy');
      start.textContent = 'Show me around';
      start.onclick = () => room.visit(tour[0]!);
      const from = Object.values(pages).find((p) => '#' + p.slug === location.hash);
      if (from) room.visit(from.id, false);
      else if (asked) start.click();
    })
    .catch(plain);
}
if (location.hash === '#work') openers.work?.();

// Free hosting adds a badge in the corner, a little later than the page. The page moves out of its way.
const badge = () => {
  if (!document.querySelector('#nl-badge-frame')) return;
  arrivals.disconnect();
  root.classList.add('badge');
  dispatchEvent(new Event('resize'));
};
const arrivals = new MutationObserver(badge);
arrivals.observe(document.body, { childList: true });
badge();
