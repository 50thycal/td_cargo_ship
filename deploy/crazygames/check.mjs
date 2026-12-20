// Checks the built CrazyGames upload (dist-crazygames/, `npm run
// build:crazygames`) against CrazyGames' requirements and what this build
// promises (docs/CRAZYGAMES.md): no dev or Test Lab tools, no data sent
// anywhere, no links off the game, the SDK on the page, relative paths, and
// the size and file-count limits.
//   npm run check:crazygames
// Exits 1 with every problem listed.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const OUT = process.argv[2] ?? 'dist-crazygames';
const problems = [];
const fail = (msg) => problems.push(msg);

if (!existsSync(join(OUT, 'index.html'))) {
  console.error(`check:crazygames: ${OUT}/index.html is missing. Run npm run build:crazygames first.`);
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
const code = files.filter((p) => /\.(js|html)$/.test(p));

// 1. Size and count (docs.crazygames.com/requirements/technical): 1,500 files
// at most; 20 MB is the mobile homepage's limit for the first download, and
// the whole game is held to it so the first download can never pass it.
const MAX_FILES = 1500;
const MAX_BYTES = 20 * 1024 * 1024;
const bytes = files.reduce((n, p) => n + statSync(p).size, 0);
if (files.length > MAX_FILES) fail(`${files.length} files, over CrazyGames' ${MAX_FILES}`);
if (bytes > MAX_BYTES) fail(`${(bytes / 1048576).toFixed(1)} MB, over the 20 MB mobile limit`);

// 2. What must not ship: dev and Test Lab tools, and every path that sends
// data (the beta's play logs, feedback and consent card).
const FORBIDDEN = [
  ['Test Lab', 'the Test Lab'],
  ['Skip wave', 'campaign tools'],
  ['Download log', 'play-log download'],
  ['Developer mode', 'developer mode'],
  ['Free Play', 'Free Play'],
  ['__v3', 'the e2e test hook'],
  ['NativePurchases', 'in-app purchase code'],
  ['Unlock the full game', 'the purchase screen'],
  ['GameCenter', 'Game Center code'],
  ['sendBeacon', 'a beacon (telemetry)'],
  ['/api/beta-log', "the beta's log endpoint"],
  ['/api/playlog', 'the playtest log endpoint'],
  ['/api/run/', "the beta's bounty run endpoints"],
  ['Send feedback', "the beta's feedback box"],
  ['Share play data', "the beta's play-data switch"],
  ['privacy.html', "the beta's privacy page"],
  ['app-farm-legal', 'a link off the game'],
  ['td-cargo-ship', 'the playtest deployment'],
  ['claude.ai/', 'a claude.ai link'],
];
for (const p of code) {
  const s = text(p);
  for (const [needle, what] of FORBIDDEN) if (s.includes(needle)) fail(`${relative(OUT, p)}: contains "${needle}" (${what})`);
}
// The only addresses the game may name: the SVG namespace and the SDK.
const ALLOWED_URLS = [/^https?:\/\/www\.w3\.org\//, /^https:\/\/sdk\.crazygames\.com\/crazygames-sdk-v3\.js$/];
for (const p of code) {
  for (const url of text(p).match(/https?:\/\/[^"'`\s)\\]+/g) ?? []) if (!ALLOWED_URLS.some((re) => re.test(url))) fail(`${relative(OUT, p)}: names ${url}`);
}
if (files.some((p) => p.endsWith('.map'))) fail('source maps are in the output');
if (files.some((p) => /assets\/(native|mapLab|web)-/.test(p))) fail('a native, Map Lab or Capacitor web chunk is in the output');

// 3. The page: the SDK before the game's code, relative paths only.
const html = text(join(OUT, 'index.html'));
const sdk = html.indexOf('<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>');
const game = html.search(/<script type="module"[^>]*src="\.\/assets\//);
if (sdk < 0) fail('index.html: no CrazyGames SDK v3 script');
if (game < 0) fail('index.html: no game script under ./assets/');
if (sdk >= 0 && game >= 0 && sdk > game) fail("index.html: the SDK script comes after the game's");
if (!/<meta name="app-flavor" content="crazygames" \/>/.test(html)) fail('index.html: not marked app-flavor crazygames');
if (/(?:src|href)="\/(?!\/)/.test(html)) fail('index.html: an absolute path (CrazyGames needs relative ones)');

if (problems.length) {
  console.error(`check:crazygames: ${problems.length} problem(s) in ${OUT}:\n- ${problems.join('\n- ')}\n\nSee docs/CRAZYGAMES.md.`);
  process.exit(1);
}
console.log(`check:crazygames: ${OUT} is clean (${files.length} files, ${(bytes / 1048576).toFixed(1)} MB).`);
