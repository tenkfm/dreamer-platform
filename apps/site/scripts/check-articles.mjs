#!/usr/bin/env node
/**
 * Checks SEO articles against the content plan (scripts/content-plan.json) and
 * the writing rules in docs/site.md. Errors fail; warnings are for a look.
 *
 *   node scripts/check-articles.mjs                 # every article
 *   node scripts/check-articles.mjs snakes rats     # only these slugs
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';

const root = new URL('../src/content/articles/', import.meta.url);
const plan = JSON.parse(readFileSync(new URL('./content-plan.json', import.meta.url), 'utf8'));
const byPath = new Map(plan.map((p) => [p.path, p]));
const only = process.argv.slice(2);
// The allowed sources, read from src/lib/sources.ts (every `cite: '...'`).
const sourcesTs = readFileSync(new URL('../src/lib/sources.ts', import.meta.url), 'utf8');
const allowedSources = new Set(
  [...sourcesTs.matchAll(/cite:\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'")),
);

const words = (t) =>
  t
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .split(/\s+/)
    .filter((w) => /\w/.test(w)).length;
const plain = (md) =>
  md
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`|]/g, ' ');
// Researchers are named by surname; a first name only where it is certain.
const SURNAMES = [
  'Aserinsky',
  'Kleitman',
  'Hobson',
  'McCarley',
  'Revonsuo',
  'Walker',
  'Helm',
  'Wamsley',
  'Stickgold',
  'Schredl',
  'Hofmann',
  'Malinowski',
  'Horton',
  'Domhoff',
  'Hall',
  'Castle',
  'Nielsen',
  'Zadra',
  'Rozen',
  'Soffer-Dudek',
  'Cartwright',
  'Krakow',
  'Levin',
  'Sharpless',
  'Barber',
  'Siclari',
  'Aspy',
  'Eichenlaub',
  'Ruby',
  'Schwitzgebel',
  'Murzyn',
  'LaBerge',
  'Voss',
  'Stumbrys',
  'Erlacher',
  'Baird',
  'Dresler',
  'Konkoly',
  'Freud',
  'Jung',
  'Hill',
  'Pesant',
  'Barrett',
  'Wright',
];
const KNOWN_NAMES = new Set([
  'Sigmund Freud',
  'Carl Jung',
  'Matthew Walker',
  'Rosalind Cartwright',
  'Antti Revonsuo',
  'Allan Hobson',
  'Robert Stickgold',
  'Stephen LaBerge',
  'Deirdre Barrett',
  'Clara Hill',
  'Michael Schredl',
  'William Domhoff',
  'Tore Nielsen',
  'Antonio Zadra',
  'Erin Wamsley',
  'Barry Krakow',
  'Ursula Voss',
  'Eric Schwitzgebel',
  'Calvin Hall',
  'Eugene Aserinsky',
  'Nathaniel Kleitman',
  'Robert McCarley',
]);
const NOT_NAMES = new Set(
  'The A An In On At By For From To Of And But Or So As If When While Then Than That This These Those Both Like Unlike Later Earlier Here There Researcher Researchers Psychologist Psychiatrist Neuroscientist Scientist Professor Dr Sleep Dream Dreams Dreamer Where Why How What Which Who After Before Since Until Even Only Also Per Via Following Building Citing Studies Study Work Works Under Over Jungian Freudian Unlike Writing Reading According Psychoanalyst Analyst Pioneer Researching Classic Modern Early Later Mid'.split(
    ' ',
  ),
);
const inventedNames = (text) =>
  [
    ...text.matchAll(
      new RegExp(`\\b([A-Z][a-z]+)\\s+(?:van der |Van de )?(${SURNAMES.join('|')})\\b`, 'g'),
    ),
  ]
    .map((m) => `${m[1]} ${m[2]}`)
    .filter((n) => !NOT_NAMES.has(n.split(' ')[0]) && !KNOWN_NAMES.has(n));

const has = (text, phrase) => text.toLowerCase().includes(phrase.toLowerCase());
const count = (text, phrase) => text.toLowerCase().split(phrase.toLowerCase()).length - 1;

let failed = 0;
let checked = 0;
for (const section of readdirSync(root)) {
  if (!existsSync(new URL(`${section}/`, root))) continue;
  for (const file of readdirSync(new URL(`${section}/`, root)).filter((f) => f.endsWith('.md'))) {
    const slug = file.replace(/\.md$/, '');
    if (only.length && !only.includes(slug)) continue;
    checked++;
    const path = `/${section}/${slug}`;
    const raw = readFileSync(new URL(`${section}/${file}`, root), 'utf8');
    const errors = [];
    const warnings = [];
    const [, front, ...rest] = raw.split(/^---$/m);
    const body = rest.join('---');
    let data;
    try {
      data = parse(front);
    } catch (e) {
      console.log(`✗ ${path}\n    frontmatter is not valid YAML: ${e.message.split('\n')[0]}`);
      failed++;
      continue;
    }
    const item = byPath.get(path);
    if (!item) errors.push('not in the content plan (check the folder and file name)');
    else {
      if (data.title !== item.title) errors.push(`title must be the plan's: "${item.title}"`);
      if (data.keyword !== item.keyword)
        errors.push(`keyword must be the plan's: "${item.keyword}"`);
      if (data.cluster !== item.cluster) errors.push(`cluster must be "${item.cluster}"`);
      if (Boolean(data.p1) !== item.p1) errors.push(`p1 must be ${item.p1}`);
    }
    const kw = data.keyword ?? '';
    // What the build's schema (src/content.config.ts) would refuse.
    if ((data.title ?? '').length > 60) errors.push('title over 60 characters');
    const dl = (data.description ?? '').length;
    if (dl < 70 || dl > 155) errors.push(`description ${dl} characters, want 70-155`);
    const sa = words(data.shortAnswer ?? '');
    if (sa < 40 || sa > 60) errors.push(`shortAnswer ${sa} words, want 40-60`);
    const cl = (data.contextCta ?? '').length;
    if (cl < 40 || cl > 320) errors.push(`contextCta ${cl} characters, want 40-320`);
    const faq = data.faq ?? [];
    if (faq.length < 4 || faq.length > 6) errors.push(`${faq.length} FAQ entries, want 4-6`);
    for (const f of faq) {
      const n = words(f.a ?? '');
      if (n < 40 || n > 80)
        errors.push(`FAQ answer "${(f.q ?? '').slice(0, 40)}" ${n} words, want 40-80`);
    }
    for (const src of data.sources ?? [])
      if (!allowedSources.has(src))
        errors.push(`source not in src/lib/sources.ts: ${src.slice(0, 60)}...`);
    if (!(data.published instanceof Date) && !/^\d{4}-\d{2}-\d{2}$/.test(String(data.published)))
      errors.push('published must be a date (YYYY-MM-DD)');
    const text = plain(body);
    const total = words(
      `${data.shortAnswer ?? ''} ${text} ${(data.faq ?? []).map((f) => f.a).join(' ')}`,
    );
    if (total < 1800 || total > 2700) errors.push(`length ${total} words, want 1800-2500`);
    if (!has(data.description ?? '', kw)) errors.push('main keyword missing from description');
    const first100 = `${data.shortAnswer ?? ''} ${text}`.split(/\s+/).slice(0, 100).join(' ');
    if (!has(first100, kw)) errors.push('main keyword missing from the first 100 words');
    const h2 = [...body.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    const h3 = [...body.matchAll(/^### (.+)$/gm)].map((m) => m[1]);
    if (/^# /m.test(body)) errors.push('no H1 in the body - the title is the H1');
    if (h2.length < 6) errors.push(`${h2.length} H2 sections, want the 7 blocks of the plan`);
    if (h3.length < 5) errors.push(`${h3.length} H3, want 5-10 dream variants`);
    if (!h2.some((h) => has(h, kw))) warnings.push('main keyword in no H2');
    const uses = count(`${data.title} ${data.shortAnswer ?? ''} ${text}`, kw);
    if (uses < 3 || uses > 9) warnings.push(`main keyword used ${uses} times, aim for 4-7`);
    const ctas = (body.match(/<!--\s*cta\s*-->/g) ?? []).length;
    if (ctas !== 1)
      errors.push(`${ctas} <!-- cta --> markers, want exactly 1 (end of the context section)`);
    if (!/^\|.+\|\s*$/m.test(body)) errors.push('no table');
    if (/[—–]/.test(raw)) errors.push('em or en dash - use a plain hyphen');
    const names = [...new Set(inventedNames(raw))];
    if (names.length)
      errors.push(`name researchers by surname only (unverified first name): ${names.join(', ')}`);
    const links = [...body.matchAll(/\]\((\/[^)#\s]+)(#[^)]*)?\)/g)].map((m) => m[1]);
    const broken = links.filter(
      (l) =>
        !byPath.has(l) &&
        ![
          '/articles',
          '/dream-meaning',
          '/sleep',
          '/lucid-dreaming',
          '/dream-interpretation',
        ].includes(l),
    );
    if (broken.length) errors.push(`links outside the plan: ${[...new Set(broken)].join(', ')}`);
    if (item) {
      const cluster = plan
        .filter((p) => p.cluster === item.cluster && p.path !== path)
        .map((p) => p.path);
      const same = new Set(links.filter((l) => cluster.includes(l)));
      const want = Math.min(3, cluster.length);
      if (same.size < want) errors.push(`${same.size} links to its own cluster, want ${want}`);
      if (new Set(links).size < 3) errors.push('fewer than 3 internal links');
    }
    if (/\bhttps?:\/\//.test(body)) warnings.push('external link in the body');
    if (errors.length) failed++;
    const mark = errors.length ? '✗' : warnings.length ? '~' : '✓';
    console.log(`${mark} ${path} (${total} words)`);
    for (const e of errors) console.log(`    error: ${e}`);
    for (const w of warnings) console.log(`    warning: ${w}`);
  }
}
console.log(`\n${checked} checked, ${failed} with errors`);
process.exit(failed ? 1 : 0);
