// Run after generating the production films: node scripts/check-cloud-loop.mjs [ffmpeg]
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

for (const name of ['portrait', 'wide', 'uhd', 'portrait-lite', 'wide-lite']) {
  const file = fileURLToPath(new URL(`../public/images/hero/seceda/${name}.mp4`, import.meta.url));
  const size = 256 * 144;
  const frames = execFileSync(process.argv[2] || 'ffmpeg', ['-loglevel', 'error', '-i', file, '-an',
    '-vf', 'scale=256:144,format=gray', '-fps_mode', 'passthrough', '-f', 'rawvideo', 'pipe:1'], { maxBuffer: size * 193 });
  assert.equal(frames.length, size * 192);
  const diff = Array.from({ length: 192 }, (_, i) => {
    const a = i*size, b = ((i+1) % 192)*size;
    let sum = 0;
    for (let j=0; j<size; j++) sum += Math.abs(frames[a+j]-frames[b+j]);
    return sum / size;
  });
  const seam = diff.at(-1);
  const adjacent = diff.slice(0, 24).concat(diff.slice(-25, -1)).sort((a,b)=>a-b);
  assert.ok(Math.min(...diff) > .04, `${name}: static frame`);
  assert.ok(seam < 2.2 * adjacent[45], `${name}: hard cut at wrap`);
  console.log(`${name}: 192 moving frames; seam delta ${seam.toFixed(3)}, adjacent median ${adjacent[24].toFixed(3)} (0–255).`);
}
