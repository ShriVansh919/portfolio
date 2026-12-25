/** The resume. It feeds the /resume page, the sheet inside the room and the PDF. */
import { me, projects } from './content.ts';

const live = (id: string) => projects.find((p) => p.id === id)!;
export const resume = {
  title: 'Full-Stack Developer',
  summary:
    'Third-year B.Tech Computer Science student seeking a 2026–27 software engineering internship. Ships working software: full-stack React, Next.js and Express web apps, a tested frontend and a Flutter mobile app.',
  skills: [
    [
      'Comfortable with',
      'JavaScript, TypeScript, React, HTML5 and CSS3, Node.js, Express, REST APIs, Flutter and Dart, Git and GitHub, Linux',
    ],
    [
      'Used in projects',
      'Next.js, Three.js, MongoDB, SQLite, Tailwind CSS, Vite, Zod, Cloudflare Workers, TanStack Query, Radix UI, JWT auth, Firebase, Bootstrap, Playwright, Vitest, Open-Meteo API, Gemini API',
    ],
    ['Learning now', 'PostgreSQL, Prisma, Redis, BullMQ, WebSockets, Docker, GitHub Actions, Java and DSA, Python'],
  ],
  projects: [
    {
      name: 'AeroLink',
      what: 'Link shortener with live clicks',
      stack: 'React, TypeScript, Tailwind CSS, Express, MongoDB',
      year: '2026',
      site: live('aero').site,
      code: live('aero').code,
      points: [
        'Clicks appear the moment they happen: the server watches MongoDB through a change stream and sends each click to the right open page with server-sent events.',
        'Recording a click is one atomic update, and clicks are kept per hour inside the link.',
        'No sign-up. A visitor is a random key in an HttpOnly cookie and only its hash is stored. No IP addresses are stored.',
        'Server tests run against a real, temporary MongoDB.',
      ],
    },
    {
      name: 'TripIntel',
      what: 'AI trip planner',
      stack: 'Next.js 16, React 19, TypeScript, Three.js, Zod, Cloudflare Workers',
      year: '2026',
      site: live('trip').site,
      code: live('trip').code,
      points: [
        'Turns a sentence into a trip on a 3D globe: days with real sights, train times from open timetables, and a cost to compare with your budget.',
        'The AI only picks cities and nights. Plain, tested code checks them against map data and works out the days, rides and costs.',
        'Web findings with a number their source does not contain are dropped. Shared trips travel inside the link, so no trip is stored on a server.',
      ],
    },
    {
      name: 'SkyCast',
      what: 'Weather app',
      stack: 'React 18, TypeScript, Tailwind CSS, TanStack Query, Radix UI',
      year: '2025',
      site: live('sky').site,
      code: live('sky').code,
      points: [
        'Current, hourly and 7-day forecasts from Open-Meteo, with cached API calls and accessible Radix components.',
        'Covered by a Playwright and Vitest suite.',
      ],
    },
    {
      name: 'Kisan Bazaar',
      what: 'Android app for farm produce',
      stack: 'Flutter, Dart, Provider, SharedPreferences, Material 3',
      year: '2025',
      site: live('kisan').site,
      code: live('kisan').code,
      points: [
        'Works offline: 26 products in 5 categories ship inside the app, with live cart totals and order history.',
        'Validated sign-in that remembers the session. Passes flutter analyze, widget tests and unit tests.',
      ],
    },
    {
      name: 'EPUB to Audiobook',
      what: 'Personal tool, not published',
      stack: 'Python, DeepSeek R1, Qwen3-TTS',
      year: '2025 to now',
      points: ['Two-model pipeline that turns books into speech, tuned for two graphics cards with little memory.'],
    },
  ] as { name: string; what: string; stack: string; year: string; site?: string; code?: string; points: string[] }[],
  school: { name: 'GLA University, Mathura', what: 'B.Tech, Computer Science and Engineering', year: '2024 to 2028 (expected)' },
};

const short = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/$/, '');
const a = (u: string) => `<a href="${u}">${short(u)}</a>`;

export const resumeHTML = (level: 1 | 2 = 1) => {
  const h = level,
    s = h + 1,
    t = h + 2;
  return `<header><h${h}>${me.name}</h${h}><p class="role">${resume.title}</p>
<p class="contact"><span>${me.city}</span><a href="mailto:${me.email}">${me.email}</a>${a(me.github)}</p></header>
<p class="summary">${resume.summary}</p>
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
<section><h${s}>Skills</h${s}><dl>${resume.skills.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
<section><h${s}>Education</h${s}><article><h${t}>${resume.school.name}</h${t}><p class="year">${resume.school.year}</p><p class="stack">${resume.school.what}</p></article></section>`;
};
