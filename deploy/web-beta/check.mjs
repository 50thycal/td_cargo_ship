// Checks the built web beta (dist-beta/, `npm run build:beta`) before it is
// deployed: no developer, playtest or Test Lab tools, no secrets or private
// links, no log upload, no native or purchase code, and the page's share card
// and manifest in place. docs/WEB_BETA.md.
//   npm run check:beta
// Exits 1 with every problem listed.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const OUT = process.argv[2] ?? 'dist-beta';
const problems = [];
const fail = (msg) => problems.push(msg);

if (!existsSync(join(OUT, 'index.html'))) {
  console.error(`check:beta: ${OUT}/index.html is missing. Run npm run build:beta first.`);
  process.exit(1);
}

const files = [];
const walk = (dir) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(p);
  }
};
walk(OUT);
const text = (p) => readFileSync(p, 'utf8');
const code = files.filter((p) => /\.(js|html|css|webmanifest|json|txt)$/.test(p) && !p.includes('/v3/audio/'));

// 1. Tools and debug paths that must not ship (the bundle is minified, so
// these are the words their buttons and screens carry).
const FORBIDDEN = [
  ['Test Lab', 'the Test Lab'],
  ['Skip wave', 'campaign tools (Skip wave)'],
  ['Skip map', 'campaign tools (Skip map)'],
  ['Add a note', 'playtest notes'],
  ['Rate wave', 'playtest wave ratings'],
  ['Download log', 'play-log download'],
  ['Download telemetry', 'telemetry download'],
  ['Developer mode', 'developer mode'],
  ['Sound board', 'the developer sound board'],
  ['Free Play', 'Free Play (any map, any weapon)'],
  ['data-maplab', 'the Map & Convoy Lab'],
  ['Map Analytics', 'the Map & Convoy Lab'],
  ['__v3', 'the e2e test hook on window'],
  ['palate-keys', 'the in-game keyboard'],
  ['class Mimic', 'the bot that plays runs'],
  ['NativePurchases', 'in-app purchase code'],
  ['Unlock the full game', 'the purchase screen'],
  ['Restore purchase', 'the purchase screen'],
  ['GameCenter', 'Game Center code'],
  ['capacitorjs.com', 'the Capacitor runtime'],
];
// 2. Secrets, private addresses and the play-log store.
const SECRET = [
  [/\/api\/playlog/, 'the playtest log endpoint'],
  [/blob\.vercel-storage\.com|vercel_blob_rw_|BLOB_READ_WRITE/i, 'the Vercel Blob store or its token'],
  [/claude\.ai\//, 'a claude.ai link (the hub or review pages)'],
  [/td-cargo-ship/, 'the playtest deployment'],
  [/50cals-projects/, 'the Vercel team'],
  [/localhost|127\.0\.0\.1/, 'a local address'],
  [/(?:ghp|gho|github_pat)_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[bp]-/, 'a token'],
  [/process\.env|import\.meta\.env\.(?!BASE_URL)/, 'an environment value'],
  [/BOUNTY_SECRET|bounty\/runs\//, "the bounty secret or the bounty store's paths (server only)"],
  [/@[a-z0-9.-]+\.(?:com|net|org)\b/i, 'an email address'],
];
// The only addresses the page may name.
// The main public address is named once, to move new visitors from the old
// one (betaShare.ts toCanonicalHost).
const ALLOWED_URLS = [/^https?:\/\/www\.w3\.org\//, /^https:\/\/app-farm-legal\.vercel\.app\/straitwatch\/privacy$/, /^https:\/\/straitwatch-game\.vercel\.app(\$\{|\/|$)/];

for (const p of code) {
  const s = text(p);
  // (Stylesheets are left out: a rule for a screen the beta never builds
  // carries no code.)
  if (!p.endsWith('.css')) for (const [needle, what] of FORBIDDEN) if (s.includes(needle)) fail(`${p}: contains "${needle}" (${what})`);
  for (const [re, what] of SECRET) if (re.test(s)) fail(`${p}: matches ${re} (${what})`);
  if (p.endsWith('.js')) {
    for (const url of s.match(/https?:\/\/[^"'`\s)\\]+/g) ?? []) if (!ALLOWED_URLS.some((re) => re.test(url))) fail(`${p}: names ${url}, not on the beta's list of addresses`);
    // A beacon only for the beta's own log, sent as the page closes
    // (betaShare.ts post), never to anyone else.
    if (s.includes('sendBeacon') && !s.includes('/api/beta-log')) fail(`${p}: has a beacon that isn't the beta's own log`);
    if (/\bfetch\(/.test(s) && !/fetch\([^)]*v3\/audio|fetch\([\w$]+\+[\w$]+\)/.test(s)) fail(`${p}: has a fetch() that isn't the audio loader`);
  }
}
if (files.some((p) => p.endsWith('.map'))) fail('source maps are in the output');
// Play logs and feedback go to the beta's own endpoint, and nowhere else.
if (!code.some((p) => p.endsWith('.js') && text(p).includes('/api/beta-log'))) fail('the bundle does not use the beta log endpoint (/api/beta-log)');
if (!existsSync(join(OUT, 'privacy.html'))) fail('privacy.html is missing');
else if (/<script/i.test(text(join(OUT, 'privacy.html')))) fail('privacy.html has a script');
if (files.some((p) => /assets\/(native|mapLab|web)-/.test(p))) fail('a native, Map Lab or Capacitor web chunk is in the output');

// 3. The page.
const html = text(join(OUT, 'index.html'));
const need = (re, what) => re.test(html) || fail(`index.html: ${what}`);
need(/<meta name="app-flavor" content="beta" \/>/, 'not marked app-flavor beta');
need(/<title>Straitwatch[^<]*<\/title>/, 'no title');
need(/<meta property="og:image" content="https:\/\/[^"]+\/og\.png" \/>/, 'no absolute og:image');
need(/<meta name="twitter:card" content="summary_large_image" \/>/, 'no Twitter large-image card');
need(/<meta property="og:title" content="[^"]+" \/>/, 'no og:title');
need(/<meta property="og:description" content="[^"]+" \/>/, 'no og:description');
need(/<link rel="manifest" href="\.?\/manifest\.webmanifest" \/>/, 'no manifest link');
need(/href="\.\/privacy\.html"/, "no privacy link");
if (/<script(?![^>]*\bsrc=)[^>]*>/.test(html)) fail('index.html: an inline script (the CSP allows none)');
const og = join(OUT, 'og.png');
if (!existsSync(og)) fail('og.png is missing');
else {
  const b = readFileSync(og);
  if (b.length < 1000 || b.readUInt32BE(16) !== 1200 || b.readUInt32BE(20) !== 630) fail('og.png is not a 1200x630 PNG');
  if (b.length > 5 * 1024 * 1024) fail('og.png is over 5 MB (X rejects it)');
}
const manifest = JSON.parse(text(join(OUT, 'manifest.webmanifest')));
if (manifest.start_url !== '/') fail(`manifest start_url is ${manifest.start_url}, not /`);
for (const i of manifest.icons) if (!existsSync(join(OUT, i.src))) fail(`manifest icon ${i.src} is missing`);

if (problems.length) {
  console.error(`check:beta: ${problems.length} problem(s) in ${OUT}:\n- ${problems.join('\n- ')}\n\nSee docs/WEB_BETA.md (deploy/web-beta/plugin.ts strips the beta's dev code).`);
  process.exit(1);
}
console.log(`check:beta: ${OUT} is clean (${code.length} files checked).`);
