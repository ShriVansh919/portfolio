// Takes the picture that stands in for the room while the live one loads: npm run still
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';

const root = join(import.meta.dirname, '..');
const server = await createServer({ root, server: { host: '127.0.0.1', port: 4391 }, logLevel: 'error' });
await server.listen();
const profile = await mkdtemp(join(tmpdir(), 'still-'));
const chrome = spawn(
  process.env.CHROME ?? 'chromium',
  [
    '--headless=new',
    '--no-first-run',
    '--disable-extensions',
    '--use-angle=gl-egl',
    '--ignore-gpu-blocklist',
    '--remote-debugging-port=4392',
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, ask) => {
  for (let i = 0; i < 120; i++) {
    const v = await ask().catch(() => null);
    if (v) return v;
    await wait(500);
  }
  throw new Error(`${what} took too long.`);
};

/** Runs in the page: draws the room once, larger than the screen, and cuts out the part where the room is. */
const shoot = async (ratio) => {
  const { e } = window.room,
    r = e.renderer,
    { covers, whole } = await import('/src/frame.ts'),
    box = covers(whole().box);
  r.setAnimationLoop(null);
  r.setPixelRatio(ratio);
  r.setSize(e.w, e.h, false);
  r.render(e.scene, e.camera);
  const c = document.createElement('canvas');
  c.width = Math.round(box.w * ratio);
  c.height = Math.round(box.h * ratio);
  c.getContext('2d').drawImage(r.domElement, box.x * ratio, box.y * ratio, box.w * ratio, box.h * ratio, 0, 0, c.width, c.height);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.8)),
    bytes = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (const v of bytes) text += String.fromCharCode(v);
  return btoa(text);
};

try {
  const page = await until('Chromium', async () =>
    (await (await fetch('http://127.0.0.1:4392/json')).json()).find((x) => x.type === 'page'),
  );
  const socket = new WebSocket(page.webSocketDebuggerUrl),
    waiting = new Map();
  await new Promise((ok) => (socket.onopen = ok));
  socket.onmessage = (m) => {
    const { id, result } = JSON.parse(m.data);
    waiting.get(id)?.(result);
  };
  let n = 0;
  const send = (method, params = {}) =>
    new Promise((ok) => {
      waiting.set(++n, ok);
      socket.send(JSON.stringify({ id: n, method, params }));
    });
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
    return r.result.value;
  };
  for (const [width, height, ratio, file] of [
    [1600, 900, 1.15, 'still.webp'],
    [430, 932, 2, 'still-tall.webp'],
  ]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'http://127.0.0.1:4391/' });
    await wait(500);
    await until('The room', () => run(`!!window.room && document.documentElement.classList.contains('ready')`));
    await wait(2500);
    const data = await run(`(${shoot})(${ratio})`);
    await writeFile(join(root, 'public/room', file), Buffer.from(data, 'base64'));
    console.log(file, Math.round((data.length * 0.75) / 1024), 'KB');
  }
} finally {
  chrome.kill();
  await server.close();
  await wait(400);
  await rm(profile, { recursive: true, force: true, maxRetries: 5 });
}
