/** The resume. It feeds the /resume page, the sheet inside the room and the PDF. */
import { me, projects } from './content.ts';

const live = (id: string) => projects.find((p) => p.id === id)!;
export const resume = {
  title: 'Full-Stack Developer',
  summary:
    'Third-year B.Tech Computer Science student open to software engineering internships and full-time roles. I build, test and deploy full-stack web apps and Android apps. Every project below is live, with its code on GitHub.',
  /** The room's printer shows the first two rows. */
  skills: [
    ['Languages', 'TypeScript, JavaScript, Java, Dart, HTML, CSS'],
    ['Web and mobile', 'React, Next.js, Tailwind CSS, Three.js, WebGL, GLSL, Vite, Flutter, Provider'],
    ['Backend', 'Node.js, Express, REST APIs, WebSockets, server-sent events, Zod, LLM APIs (Gemini)'],
    ['Databases', 'MongoDB, SQLite, Firebase'],
    ['Testing and tools', 'Vitest, Supertest, Flutter tests, Git, GitHub, Linux, Cloudflare Workers and Durable Objects, Render'],
    ['Problem solving', '85+ LeetCode problems solved in Java'],
    ['Learning now', 'PostgreSQL, Redis, Docker, Python'],
  ],
  projects: [
    {
      name: 'AeroLink',
      what: 'Real-time link shortener',
      stack: 'React 19, TypeScript, Tailwind CSS, Node.js, Express 5, MongoDB',
      year: '2026',
      site: live('aero').site,
      code: live('aero').code,
      points: [
        'Built a link shortener whose dashboard shows every click as it happens, using MongoDB change streams and server-sent events.',
        'Made click counting one atomic database update, and secured the API with strict validation, rate limits and hashed visitor keys.',
        'Wrote 15 server tests that run against a real MongoDB replica set, covering redirects, ownership and live updates.',
      ],
    },
    {
      name: 'TripIntel',
      what: 'AI trip planner',
      stack: 'Next.js 16, React 19, TypeScript, Three.js, Zod, Gemini, Cloudflare Workers',
      year: '2026',
      site: live('trip').site,
      code: live('trip').code,
      points: [
        'Built a planner that turns one sentence into a costed daily plan on a 3D globe, from 26,000+ places and 57,000+ sights.',
        'Limited the AI to picking cities and nights. Tested code validates its answer, then works out the days, rides and budget.',
        'Guarded against made-up facts by dropping any web finding with a number that its source does not contain.',
        'Deployed it on Cloudflare Workers with 59 automated tests, share links and offline access to opened trips.',
      ],
    },
    {
      name: 'CollabBoard',
      what: 'Real-time whiteboard with drawing games',
      stack: 'TypeScript, WebSockets, Cloudflare Durable Objects, SQLite, WebGL 2, Vitest',
      year: '2026',
      site: live('board').site,
      code: live('board').code,
      points: [
        'Built a shared whiteboard where lines reach other screens as they are drawn. Each board runs on its own SQLite-backed Durable Object.',
        'Designed three idempotent operations, so work done offline is resent safely and undo and full replay come from the same data.',
        'Wrote a WebGL shader that stacks up to six sheets and mixes their inks, and 45 tests for the server, game rules and scoring.',
      ],
    },
    {
      name: '3D Portfolio',
      what: 'Interactive room in the browser',
      stack: 'Three.js, TypeScript, GLSL, Vite, Blender',
      year: '2026',
      site: me.site,
      code: 'https://github.com/ShriVansh919/portfolio',
      points: [
        'Built a 3D room where each project is an object to play with, lit by custom shaders, with a plain page for browsers without WebGL.',
      ],
    },
    {
      name: 'Kisan Bazaar',
      what: 'Offline-first Android marketplace',
      stack: 'Flutter, Dart, Provider, SharedPreferences, Material 3',
      year: '2026',
      site: live('kisan').site,
      code: live('kisan').code,
      points: [
        'Built a farm produce app that works without a signal, with a cart and order history. Released as an APK, with unit and widget tests.',
      ],
    },
    {
      name: 'SkyCast',
      what: 'Weather on a 3D watch',
      stack: 'Three.js, TypeScript, GLSL, Vite, Cloudflare Workers, Vitest',
      year: '2026',
      site: live('sky').site,
      code: live('sky').code,
      points: [
        'Built a 3D watch, modelled and shaded in code, whose hand turns through a 7-day forecast. Works offline, with 32 automated tests.',
      ],
    },
  ] as { name: string; what: string; stack: string; year: string; site?: string; code?: string; points: string[] }[],
  /** The certificate says training, not internship, so the resume does too. */
  training: {
    name: 'Beta-Labs',
    what: 'Flutter Hybrid Mobile App Development',
    detail: '90-hour training with certificate',
    year: 'June to July 2026',
  },
  school: { name: 'GLA University, Mathura', what: 'B.Tech, Computer Science and Engineering', year: '2024 to 2028 (expected)' },
};

const short = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const a = (u: string) => `<a href="${u}">${short(u)}</a>`;

/** The phone number is only for the private PDF (see scripts/pdf.mjs). The site never passes one. */
export const resumeHTML = (level: 1 | 2 = 1, phone = '') => {
  const h = level,
    s = h + 1,
    t = h + 2;
  return `<header><h${h}>${me.name}</h${h}><p class="role">${resume.title}</p>
<p class="contact"><span>${me.city}</span>${phone && `<span>${phone}</span>`}<a href="mailto:${me.email}">${me.email}</a>${[me.site, me.github, me.linkedin, me.leetcode].map(a).join('')}</p></header>
<p class="summary">${resume.summary}</p>
<section><h${s}>Skills</h${s}><dl>${resume.skills.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
<section><h${s}>Projects</h${s}>${resume.projects
    .map(
      (p) =>
        `<article><h${t}>${p.name} <span>${p.what}</span></h${t}><p class="year">${p.year}</p><p class="stack">${p.stack}</p><ul>${p.points.map((x) => `<li>${x}</li>`).join('')}</ul>${
          p.code
            ? `<p class="links">${[p.site, p.code]
                .filter(Boolean)
                .map((u) => a(u!))
                .join('')}</p>`
            : ''
        }</article>`,
    )
    .join('')}</section>
<section><h${s}>Education and training</h${s}><article><h${t}>${resume.school.name} <span>${resume.school.what}</span></h${t}><p class="year">${resume.school.year}</p></article><article><h${t}>${resume.training.name} <span>${resume.training.what}, ${resume.training.detail}</span></h${t}><p class="year">${resume.training.year}</p></article></section>`;
};
