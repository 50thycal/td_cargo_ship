// Lays the iteration story (video/<name>.story.json) over a finished cut, in the lower band under the game,
// in the same style as the section labels (white bold in a dark box, a cyan line under it).
// Usage: node video/overlay-story.mjs <in.mp4> <out.mp4> [story.json]
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const [src, out, storyFile = new URL('./devlog1.story.json', import.meta.url).pathname] = process.argv.slice(2);
const FONT = ['/usr/share/fonts/opentype/inter/Inter-Bold.otf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'].find(existsSync);
const { captions } = JSON.parse(readFileSync(storyFile, 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'story-'));
const HEAD = 64;
const SUB = 46;
const Y = 1390; // the band under the game (the game sits at about y 660-1260 in the 9:16 frame)
const f = [];
captions.forEach((c, i) => {
  const en = `enable='between(t,${c.from},${c.to})'`;
  const alpha = `alpha='min(1,(t-${c.from})/0.2)'`;
  const file = (name, text) => {
    const p = join(dir, `${i}-${name}.txt`);
    writeFileSync(p, text);
    return p;
  };
  f.push(`drawtext=textfile='${file('h', c.head)}':fontfile='${FONT}':fontsize=${HEAD}:fontcolor=white:box=1:boxcolor=0x0a1620@0.78:boxborderw=18:x=(w-text_w)/2:y=${Y}:shadowcolor=black@0.8:shadowx=0:shadowy=3:${en}:${alpha}`);
  (c.sub ?? []).forEach((line, li) => {
    f.push(`drawtext=textfile='${file(`s${li}`, line)}':fontfile='${FONT}':fontsize=${SUB}:fontcolor=0x8fe3ff:x=(w-text_w)/2:y=${Y + HEAD + 44 + Math.round(li * SUB * 1.4)}:shadowcolor=black@0.9:shadowx=0:shadowy=2:${en}:${alpha}`);
  });
});
const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', f.join(','), '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-maxrate', '4M', '-bufsize', '8M', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', '60', '-c:a', 'copy', '-movflags', '+faststart', out], { stdio: 'inherit' });
process.exit(r.status ?? 1);
