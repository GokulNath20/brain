/**
 * Refreshes data/source from the website's own text.
 *
 *   npm run sync -- ../PersonalWebsite
 *
 * The website build writes all its text to api/_lib/site-knowledge.js. This cuts that text into the
 * sections listed in data/sections.json, where each entry is a file name and the words the section starts with.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const site = process.argv[2];
if (!site) throw new Error('Say where the website repo is: npm run sync -- ../PersonalWebsite');
const data = path.resolve(import.meta.dirname, '../data');
const { SITE_KNOWLEDGE: text } = (await import(pathToFileURL(path.resolve(site, 'api/_lib/site-knowledge.js')).href)) as { SITE_KNOWLEDGE: string };
const markers = JSON.parse(fs.readFileSync(path.join(data, 'sections.json'), 'utf8')) as Record<string, string>;

const found = Object.entries(markers).map(([id, words]) => ({ id, words, at: text.indexOf(words) }));
const missing = found.filter((s) => s.at < 0);
const present = found.filter((s) => s.at >= 0).sort((a, b) => a.at - b.at);
const changed: string[] = [];

present.forEach((s, i) => {
  if (s.id.startsWith('-')) return;
  const body = text.slice(s.at, present[i + 1]?.at).replace(/^## .*\n/, '').replace(/\n\d\d\.\d\s*$/, '').trim() + '\n';
  const file = path.join(data, 'source', `${s.id}.txt`);
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === body) return;
  fs.writeFileSync(file, body);
  changed.push(s.id);
});

console.log(changed.length ? `Changed: ${changed.join(', ')}` : 'Already up to date.');
if (missing.length) console.log(`Not on the website, so left as they were: ${missing.map((s) => s.id).join(', ')}. Hide or remove their nodes if that is not on purpose.`);
console.log('Next: read `git diff data/source`, update data/nodes and data/connections.json to match, then run `npm test`.');
