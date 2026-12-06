// Finds the App methods (src/v3/ui/app.ts) that no live code in the beta
// bundle calls, to keep plugin.ts STRIP_METHODS complete. Builds the beta,
// strips what it found dead, and repeats until nothing new turns up.
//   node deploy/web-beta/find-dead.mjs
// A method counts as dead when its name appears in the minified bundle only
// once (its own definition). Property names survive minification, so this
// is conservative: a name shared with anything else is kept.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';

const src = readFileSync('src/v3/ui/app.ts', 'utf8');
const sf = ts.createSourceFile('app.ts', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
const methods = new Set();
const visit = (n) => {
  if (ts.isClassDeclaration(n) && n.name?.text === 'App') {
    for (const m of n.members) if ((ts.isMethodDeclaration(m) || ts.isGetAccessorDeclaration(m)) && m.body && ts.isIdentifier(m.name)) methods.add(m.name.text);
  }
  ts.forEachChild(n, visit);
};
visit(sf);

const plugin = readFileSync('deploy/web-beta/plugin.ts', 'utf8');
const listed = new Set([...(plugin.match(/STRIP_METHODS: readonly string\[\] = \[([\s\S]*?)\];/)?.[1] ?? '').matchAll(/'([A-Za-z0-9_$]+)'/g)].map((m) => m[1]));
const dead = new Set(listed);
for (let round = 1; round < 30; round++) {
  execFileSync('npx', ['vite', 'build', '--mode', 'beta', '--logLevel', 'error'], { env: { ...process.env, BETA_STRIP_EXTRA: [...dead].join(',') }, stdio: 'inherit' });
  const js = readdirSync('dist-beta/assets').filter((f) => f.endsWith('.js')).map((f) => readFileSync(`dist-beta/assets/${f}`, 'utf8')).join('\n');
  const fresh = [...methods].filter((m) => !dead.has(m) && (js.match(new RegExp(`(?<![A-Za-z0-9_$])${m.replace(/\$/g, '\\$')}(?![A-Za-z0-9_$])`, 'g')) ?? []).length <= 1);
  console.error(`round ${round}: ${fresh.length} more dead`);
  if (!fresh.length) break;
  for (const m of fresh) dead.add(m);
}
const added = [...dead].filter((m) => !listed.has(m)).sort();
console.log(JSON.stringify({ listed: listed.size, added }, null, 1));
