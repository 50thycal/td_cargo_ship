// Prints the sprite scale lineup (lineup.ts): npx vite-node tools/v3/scale/print.ts
import { lineup } from './lineup';

for (const m of lineup()) console.log(`${m.name.padEnd(38)} ${String(m.length).padStart(4)} x ${m.width}`);
