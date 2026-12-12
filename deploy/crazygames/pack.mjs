// Zips the checked CrazyGames build (dist-crazygames/) for the Developer
// Portal upload: index.html at the zip's root, every path relative.
//   npm run pack:crazygames   (builds, checks, then runs this)
// Writes straitwatch-crazygames-<version>.zip in the repository root.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT = resolve('dist-crazygames');
if (!existsSync(join(OUT, 'index.html'))) {
  console.error('pack:crazygames: dist-crazygames/index.html is missing. Run npm run build:crazygames first.');
  process.exit(1);
}
// The web app manifest comes from public/ but nothing on the page links it.
rmSync(join(OUT, 'manifest.webmanifest'), { force: true });
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const zip = resolve(`straitwatch-crazygames-${version}.zip`);
rmSync(zip, { force: true });
execFileSync('zip', ['-r', '-q', '-X', zip, '.'], { cwd: OUT, stdio: 'inherit' });
console.log(`pack:crazygames: wrote ${zip}`);
