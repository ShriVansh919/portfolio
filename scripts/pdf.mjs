// Prints /resume/ to public/shri-vansh-resume.pdf. Run it after changing src/resume.ts: npm run pdf
// For applications: RESUME_PHONE="+91 ..." npm run pdf prints a copy with the number to private/, which git ignores.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';

const folder = join(import.meta.dirname, process.env.RESUME_PHONE ? '../private' : '../public');
await mkdir(folder, { recursive: true });
const out = join(folder, 'shri-vansh-resume.pdf');
const server = await createServer({ root: join(import.meta.dirname, '..'), server: { host: '127.0.0.1', port: 4390 }, logLevel: 'error' });
await server.listen();
const profile = await mkdtemp(join(tmpdir(), 'resume-'));
const url = `http://127.0.0.1:${server.config.server.port}/resume/`;
const args = [
  '--headless=new',
  '--no-first-run',
  '--disable-extensions',
  `--user-data-dir=${profile}`,
  '--virtual-time-budget=5000',
  '--no-pdf-header-footer',
  `--print-to-pdf=${out}`,
  url,
];
const code = await new Promise((done) =>
  spawn(process.env.CHROME ?? 'chromium', args, { stdio: 'ignore' })
    .on('exit', done)
    .on('error', () => done(1)),
);
await server.close();
await rm(profile, { recursive: true, force: true });
if (code) throw new Error('Chromium could not print the page. Set CHROME to the path of your browser.');
const pages = (await readFile(out, 'latin1')).match(/\/Type\s*\/Page\b(?!s)/g)?.length ?? 0;
console.log(`Saved ${out}, ${pages} page${pages === 1 ? '' : 's'}.`);
if (pages !== 1) process.exitCode = 1;
