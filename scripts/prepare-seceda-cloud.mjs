import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, rmdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

// Grade once at source resolution in both paths so the poster matches frame one.
const frame = execFileSync(ffmpeg, [...input, '-an', '-filter_threads', '4', '-vf', grade,
  '-frames:v', '1', '-c:v', 'png', '-threads', '1', '-f', 'image2pipe', 'pipe:1'], { maxBuffer: 40 * 1024 * 1024 });
await Promise.all([
  ...[1440, 1920, 3840].map(width => sharp(frame).resize({ width }).webp({ quality: 93 }).toFile(out(`still-${width}.webp`))),
  ...[720, 1200].map(width => sharp(frame).extract(crop).resize({ width }).webp({ quality: 93 }).toFile(out(`portrait-${width}.webp`))),
]);

// The compositor is an offline authoring tool. Deploy only the single-encoder outputs.
const work = await mkdtemp(join(tmpdir(), 'tjl-cloud-loop-'));
const raw = join(work, 'cycle.yuv');
try {
  execFileSync(process.env.PYTHON || 'python', [fileURLToPath(new URL('make-cloud-loop.py', import.meta.url)), source, ffmpeg, raw], { stdio: 'inherit' });
  encodeLoop(raw);
  execFileSync(process.execPath, [fileURLToPath(new URL('prepare-lite-films.mjs', import.meta.url)), ffmpeg], { stdio: 'inherit' });
} finally {
  await rm(raw, { force: true });
  await rmdir(work);
}
function encodeLoop(raw) {
  for (const [name, width, height, rate, buffer] of [
    ['portrait', 1080, 1620, '6M', '10M'], ['wide', 2560, 1440, '9M', '15M'], ['uhd', 3840, 2160, '17M', '28M'],
  ]) {
    const filters = ['fps=24', grade];
    if (name === 'portrait') filters.push(`crop=${crop.width}:${crop.height}:${crop.left}:${crop.top}`);
    filters.push(`scale=${width}:${height}:flags=lanczos`, 'setsar=1', 'format=yuv420p');
    execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pixel_format', 'yuv420p',
      '-video_size', '3840x2160', '-framerate', '24', '-colorspace', 'bt709', '-color_range', 'tv', '-i', raw,
      '-an', '-frames:v', '192', '-filter_threads', '4', '-vf', filters.join(','), '-g', '48', '-keyint_min', '48', '-sc_threshold', '0',
      '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-threads', '5', '-maxrate', rate, '-bufsize', buffer,
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-movflags', '+faststart', out(`${name}.mp4`)], { stdio: 'inherit' });
  }
}
