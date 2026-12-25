/** The written version of the site. Search engines, screen readers and old browsers get all of it. */
import { me, next, projects, type Project } from './content.ts';

export const links = (p: Project) =>
  `${p.site ? `<a class="btn main" href="${p.site}" target="_blank" rel="noopener">Open ${p.name}</a>` : ''}${p.code ? `<a class="btn" href="${p.code}" target="_blank" rel="noopener">Code</a>` : ''}`;
const row = (p: Project) =>
  `<li><h3>${p.name}</h3><div><p>${p.line}</p><p class="quiet">${p.stack}</p>${p.site || p.code ? `<div class="acts">${links(p)}</div>` : ''}</div></li>`;

export const pageHTML = () => `
<section><h2>Work</h2><ul class="rows">${projects.map(row).join('')}</ul></section>
<section><h2>Building next</h2><ul class="rows">${next.map(row).join('')}</ul></section>
<section class="plain"><h2>About me</h2><p>${me.about}</p><p>I use ${me.skills}. I am going deeper in ${me.learning}.</p></section>
<section class="plain"><h2>Say hi</h2><p><a href="mailto:${me.email}">${me.email}</a></p><p><a href="${me.github}" target="_blank" rel="noopener">GitHub</a> <a href="${me.linkedin}" target="_blank" rel="noopener">LinkedIn</a> <a href="/resume/">Resume</a></p></section>`;

export const person = () =>
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: me.name,
    jobTitle: me.role,
    email: me.email,
    url: 'https://shrivansh.shrivansh.workers.dev/',
    sameAs: [me.github, me.linkedin, me.leetcode],
    address: { '@type': 'PostalAddress', addressLocality: 'Kanpur', addressCountry: 'IN' },
    affiliation: { '@type': 'CollegeOrUniversity', name: 'GLA University' },
  });
