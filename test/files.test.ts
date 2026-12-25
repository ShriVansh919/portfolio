import { afterEach, expect, it, vi } from 'vitest';
import { download } from '../src/files';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('tries again when the connection drops', async () => {
  vi.useFakeTimers();
  let calls = 0;
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.includes('room.bin') && ++calls < 3) throw new TypeError('Failed to fetch');
    return new Response(url);
  });
  const files = download(true);
  await vi.runAllTimersAsync();
  expect(await (await files.model).text()).toMatch(/^\/room\/room\.bin\?v=\w{10}$/);
  expect(calls).toBe(3);
  // There is no picture decoder in this test, like in a browser from before 2023, so it asks for the older kind.
  expect(await (await files.pictures[0]![1]).text()).toContain('/room/fill.jpg');
});
it('takes the smaller pictures where the browser can read them', async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(url));
  vi.stubGlobal(
    'Image',
    class {
      src = '';
      decode = async () => {};
    },
  );
  const phone = download(true),
    computer = download(false);
  expect(await (await phone.pictures[0]![1]).text()).toContain('/room/fill-s.avif');
  expect(await (await computer.pictures[0]![1]).text()).toContain('/room/fill.avif');
  expect(await (await computer.snake).text()).toContain('/room/snake.avif');
});
it('gives up after three tries, so the plain page can take over', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
  const files = download(false),
    end = expect(files.model).rejects.toThrow('404');
  await vi.runAllTimersAsync();
  await end;
});

it('asks again when a download goes silent', async () => {
  vi.useFakeTimers();
  let calls = 0;
  vi.stubGlobal('fetch', (url: string, { signal }: RequestInit) =>
    url.includes('room.bin') && ++calls === 1
      ? new Promise((_, fail) => signal!.addEventListener('abort', () => fail(signal!.reason)))
      : Promise.resolve(new Response(url)),
  );
  const files = download(false);
  await vi.runAllTimersAsync();
  expect(await (await files.model).text()).toContain('room.bin');
  expect(calls).toBe(2);
});
