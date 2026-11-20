// Optional low-bandwidth renditions. The edit and frame timestamps stay identical.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const file = n => fileURLToPath(new URL(`../public/images/hero/seceda/${n}.mp4`, import.meta.url));
for (const [name, width, maxRate] of [['wide', 1600, '2100k'], ['portrait', 720, '1550k']]) {
  execFileSync(process.argv[2] || 'ffmpeg', ['-v', 'error', '-y', '-i', file(name), '-an', '-vf', `scale=${width}:-2:flags=lanczos`,
    '-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-threads', '5', '-g', '48', '-keyint_min', '48', '-sc_threshold', '0',
    '-maxrate', maxRate, '-bufsize', maxRate, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file(`${name}-lite`)], { stdio: 'inherit' });
}
