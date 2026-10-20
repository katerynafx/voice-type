// Regenerates the "Current default settings" table in README.md from config/*.json.
//   npm run docs         → rewrite the README
//   npm run docs:check   → exit 1 if the README is out of date (used in CI)
import { readFileSync, writeFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const defaults = read('../config/defaults.json');
const { folders } = read('../config/controls.json');

const fmt = (v) =>
  typeof v === 'boolean' ? (v ? 'on' : 'off') : typeof v === 'string' ? `\`${v.replace(/`/g, "'")}\`` : String(v);

const rows = [];
for (const f of folders) {
  const controls = f.controls.filter((c) => c.key);
  controls.forEach((c, i) => {
    const label = c.label && c.label !== c.key ? `${c.key} (${c.label})` : c.key;
    rows.push(`| ${i === 0 ? `**${f.name}**` : ''} | ${label.replace(/\|/g, '\\|')} | ${fmt(defaults[c.key])} |`);
  });
}
const table = ['| Group | Setting | Value |', '|---|---|---|', ...rows].join('\n');

const START = '<!-- settings:start -->',
  END = '<!-- settings:end -->';
const readmeUrl = new URL('../README.md', import.meta.url);
const readme = readFileSync(readmeUrl, 'utf8');
const a = readme.indexOf(START),
  b = readme.indexOf(END);
if (a < 0 || b < 0) throw new Error('README.md is missing the settings markers');
const next = `${readme.slice(0, a + START.length)}\n\n${table}\n\n${readme.slice(b)}`;

if (process.argv.includes('--check')) {
  if (next !== readme) {
    console.error('README settings table is out of date. Run: npm run docs');
    process.exit(1);
  }
} else if (next !== readme) writeFileSync(readmeUrl, next);
