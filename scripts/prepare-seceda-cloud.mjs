import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const [source, ffmpeg = 'ffmpeg'] = process.argv.slice(2);
if (!source) throw new Error('Usage: node scripts/prepare-seceda-cloud.mjs <original 4K MP4> [ffmpeg]');
const dir = new URL('../public/images/hero/seceda/', import.meta.url);
await mkdir(dir, { recursive: true });
const out = name => fileURLToPath(new URL(name, dir));
const input = ['-hide_banner', '-loglevel', 'error', '-y', '-ss', '9', '-i', source];
const crop = { left: 1600, top: 0, width: 1440, height: 2160 };
const grade = [
  'eq=contrast=1.075:brightness=-0.013:saturation=1.09:gamma=0.96',
  'colorbalance=rs=-0.014:bs=0.016:rh=0.02:bh=-0.024:pl=1',
  'huesaturation=colors=y+g:saturation=-0.32:strength=100:lightness=1',
  'unsharp=5:5:0.38:5:5:0',
].join(',');

// The master supplies the full-resolution terrain; the weather is a separate native-cadence pass.
const frame = execFileSync(ffmpeg, [...input, '-an', '-filter_threads', '4', '-vf', grade,
  '-frames:v', '1', '-c:v', 'png', '-threads', '1', '-f', 'image2pipe', 'pipe:1'], { maxBuffer: 40 * 1024 * 1024 });
await Promise.all([
  ...[1440, 1920, 3840].map(width => sharp(frame).resize({ width }).webp({ quality: 93 }).toFile(out(`still-${width}.webp`))),
  ...[720, 1200].map(width => sharp(frame).extract(crop).resize({ width }).webp({ quality: 93 }).toFile(out(`portrait-${width}.webp`))),
]);

execFileSync(process.env.PYTHON || 'python', [fileURLToPath(new URL('prepare-cloud-pass.py', import.meta.url)), source, ffmpeg], { stdio: 'inherit' });
