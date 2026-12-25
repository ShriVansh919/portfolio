import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig } from 'vite';
import { me } from './src/content.ts';
import { pageHTML, person } from './src/page.ts';
import { resumeHTML } from './src/resume.ts';

const words: Record<string, () => string> = {
  page: pageHTML,
  person,
  // The number is set only while scripts/pdf.mjs prints the private PDF, never in a build.
  resume: () => resumeHTML(1, process.env.VITEST || process.argv.includes('build') ? '' : process.env.RESUME_PHONE),
  name: () => me.name,
  role: () => me.role,
  line: () => me.line,
  email: () => me.email,
  pdf: () => me.pdf,
};

/** Changes when any file of the room does, so nobody sees an old light picture on a new model. */
const room = resolve(import.meta.dirname, 'public/room');
const version = readdirSync(room)
  .sort()
  .reduce((h, f) => h.update(readFileSync(join(room, f))), createHash('sha1'))
  .digest('hex')
  .slice(0, 10);

/** Everything in the room is drawn by our own small shaders: src/room/surface.ts and flat.ts. */
const code = resolve(import.meta.dirname, 'src/room');
const ownShaders = !readdirSync(code).some((f) => /new THREE\.(?!RawShader)\w+Material\b/.test(readFileSync(join(code, f), 'utf8')));

export default defineConfig({
  define: { __ROOM__: JSON.stringify(version) },
  appType: 'mpa',
  build: {
    target: 'es2022',
    rollupOptions: {
      input: { index: resolve(import.meta.dirname, 'index.html'), resume: resolve(import.meta.dirname, 'resume/index.html') },
    },
    chunkSizeWarningLimit: 900,
  },
  plugins: [
    {
      // The long shaders inside three stay out of the download, as long as nothing in the room needs them.
      name: 'lean',
      apply: 'build',
      transform: (code, id) =>
        ownShaders && id.endsWith('three/build/three.module.js')
          ? { code: code.replace(/^((?:var|const) \w+ = )"(?:[^"\\\n]|\\.){60,}";$/gm, '$1"";'), map: null }
          : undefined,
    },
    {
      // The page itself names what the room needs, so the downloads start together instead of one after the other.
      name: 'early',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(_, { bundle, path }) {
          const file = Object.values(bundle ?? {}).find((f) => f.type === 'chunk' && f.isDynamicEntry && f.name === 'room');
          if (!file || path !== '/index.html') return;
          const early = (attrs: Record<string, string>) => ({ tag: 'link', attrs, injectTo: 'head' as const }),
            at = (name: string) => `/room/${name}?v=${version}`;
          return [
            early({ rel: 'preload', as: 'image', href: at('still.webp'), media: '(min-aspect-ratio: 17/20)', fetchpriority: 'high' }),
            early({
              rel: 'preload',
              as: 'image',
              href: at('still-tall.webp'),
              media: 'not all and (min-aspect-ratio: 17/20)',
              fetchpriority: 'high',
            }),
            early({ rel: 'modulepreload', href: '/' + file.fileName, crossorigin: '' }),
            ...['room.json', 'room.bin'].map((n) =>
              early({ rel: 'preload', as: 'fetch', href: at(n), crossorigin: '', fetchpriority: 'low' }),
            ),
          ];
        },
      },
    },
    {
      name: 'words',
      transformIndexHtml: { order: 'pre', handler: (html) => html.replace(/\{\{(\w+)\}\}/g, (all, k: string) => words[k]?.() ?? all) },
    },
  ],
});
