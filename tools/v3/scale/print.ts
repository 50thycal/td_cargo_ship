// Prints the sprite scale table (lineup.ts): npx vite-node tools/v3/scale/print.ts
import { lineup } from './lineup';

console.log('| Unit | Real model | Real m | Was px | Target px | Now px |');
console.log('| --- | --- | --- | --- | --- | --- |');
for (const r of lineup().sort((a, b) => b.m - a.m)) console.log(`| ${r.name} | ${r.model} | ${r.m} | ${r.was} | ${r.target} | ${r.length} x ${r.width} |`);
