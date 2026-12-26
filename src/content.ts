/** Every word on the site lives here. To add a project, add an entry to `projects`. */
export const me = {
  name: 'Shri Vansh',
  role: 'Full-stack and Flutter developer',
  line: 'I build web and Android apps from start to finish.',
  about: 'Third-year computer science student at GLA University. I learn by building the whole thing.',
  email: 'shri.vansh_cs24@gla.ac.in',
  site: 'https://shrivansh.shrivansh.workers.dev/',
  github: 'https://github.com/ShriVansh919',
  linkedin: 'https://www.linkedin.com/in/shri-vansh-56ba33336/',
  leetcode: 'https://leetcode.com/u/shri_vansh919/',
  city: 'Kanpur, India',
  skills: 'TypeScript, React, Next.js, Node, Express, Flutter, MongoDB',
  learning: 'PostgreSQL and Redis',
  pdf: '/shri-vansh-resume.pdf',
};

export type Place = 'me' | 'aero' | 'trip' | 'sky' | 'kisan' | 'note' | 'board' | 'resume' | 'mail';
/** More spots that are not on the tour. */
export type Spot = Place | 'tv' | 'nook' | 'snake';
export interface Project {
  /** Its spot in the room. Leave it out and the project shows under All work only. */ id?: Place;
  name: string;
  kind: string;
  line: string;
  stack: string;
  site?: string;
  code?: string;
  /** Woken up as you arrive, because free servers fall asleep. */ wake?: boolean;
}

export const projects: Project[] = [
  {
    id: 'aero',
    name: 'AeroLink',
    kind: 'Link shortener',
    line: 'Paste a long link, get a short one, and watch every click land live.',
    stack: 'React, TypeScript, Express, MongoDB',
    site: 'https://aerolink-5t54.onrender.com/',
    code: 'https://github.com/ShriVansh919/aerolink',
    wake: true,
  },
  {
    id: 'trip',
    name: 'TripIntel',
    kind: 'AI trip planner',
    line: 'Describe a trip and get a full plan on a 3D globe, with real trains and a budget.',
    stack: 'Next.js, TypeScript, Three.js, Gemini',
    site: 'https://tripintel.shrivansh.workers.dev/',
    code: 'https://github.com/ShriVansh919/tripintel',
  },
  {
    id: 'board',
    name: 'CollabBoard',
    kind: 'Live whiteboard',
    line: 'Draw together on clear sheets whose inks mix, or play drawing games on them.',
    stack: 'TypeScript, WebGL, WebSockets, Cloudflare Durable Objects, SQLite',
    site: 'https://collabboard.shrivansh.workers.dev/',
    code: 'https://github.com/ShriVansh919/collabboard',
  },
  {
    id: 'sky',
    name: 'SkyCast',
    kind: 'Weather',
    line: 'The weather on a gold watch. Turn the hand to see any hour of the week.',
    stack: 'TypeScript, Three.js, WebGL, Cloudflare Workers',
    site: 'https://skycast.shrivansh.workers.dev/',
    code: 'https://github.com/ShriVansh919/Weather',
  },
  {
    id: 'kisan',
    name: 'Kisan Bazaar',
    kind: 'Android app',
    line: 'A farm market in your pocket that still opens without a signal.',
    stack: 'Flutter, Dart, Provider',
    site: 'https://shrivansh-kisan-bazaar.netlify.app/',
    code: 'https://github.com/ShriVansh919/Farmer-Marketplace',
  },
];

export const next: Project[] = [
  {
    id: 'note',
    name: 'SyncNote',
    kind: 'Design preview',
    line: 'A calm page to write on. The design is ready to try, and writing together comes next.',
    stack: 'JavaScript, WebGL, Cloudflare Workers',
    site: 'https://syncnote.shrivansh.workers.dev/',
    code: 'https://github.com/ShriVansh919/syncnote',
  },
];

/** The order of the tour. */
export const tour: Place[] = ['me', 'aero', 'trip', 'sky', 'kisan', 'note', 'board', 'resume', 'mail'];
