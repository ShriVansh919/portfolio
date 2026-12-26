import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { me, next, projects, tour } from '../src/content';
import { pageHTML, person } from '../src/page';
import { resumeHTML } from '../src/resume';

const page = pageHTML(),
  resume = resumeHTML();

describe('content', () => {
  it('has one project for every project stop on the tour', () => {
    for (const id of tour)
      if (!['me', 'resume', 'mail'].includes(id))
        expect(
          [...projects, ...next].filter((p) => p.id === id),
          id,
        ).toHaveLength(1);
  });
  it('links every finished project to something real', () => {
    for (const p of projects) {
      const urls = [p.site, p.code].filter((u) => u !== undefined);
      expect(urls.length, p.name).toBeGreaterThan(0);
      for (const u of urls) expect(new URL(u).protocol, p.name).toBe('https:');
    }
  });
  it('does not call unfinished projects finished', () => {
    for (const p of next) {
      if (p.site) expect(p.kind).toMatch(/preview/i);
      expect(resume).not.toContain(p.name);
    }
  });
  it('shows everything on the plain page too', () => {
    for (const p of [...projects, ...next]) expect(page).toContain(p.name);
    expect(page).toContain(`mailto:${me.email}`);
  });
  it('keeps marks and phone numbers off the site', () => {
    for (const text of [page, resume, person()]) {
      expect(text).not.toMatch(/\b(CPI|CGPA|SGPA|LPA|percentage)\b/i);
      expect(text).not.toMatch(/\+?91[\s-]?\d{5}[\s-]?\d{5}|\b\d{10}\b/);
    }
  });
  it('has the resume PDF it links to, on one page', () => {
    const file = new URL(`../public${me.pdf}`, import.meta.url);
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, 'latin1').match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(1);
  });
});
