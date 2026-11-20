// Build the browser badge from the same owner-supplied mark as the header.
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const root = new URL('../public/', import.meta.url);
const original = new URL('tjl-mark.png', root);
const mark = await readFile(original);
async function badge(size) {
  const tiny = size <= 32;
  const mask = await sharp(mark).trim({ threshold: 5 }).extractChannel('alpha')
    .resize(tiny ? 230 : 218).png().toBuffer();
  // Thicken the fine strokes optically at tab size, not in the header artwork.
  const maskURI = `data:image/png;base64,${mask.toString('base64')}`;
  const width = tiny ? 230 : 218, height = width * 233 / 320;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="256" height="256" viewBox="0 0 256 256">
  <defs><linearGradient id="sky" x2=".8" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#31525b"/><stop offset="1" stop-color="#19362f"/></linearGradient>
  <filter id="ink" x="-5%" y="-5%" width="110%" height="110%"><feMorphology operator="dilate" radius="${tiny ? 2.5 : 1}"/></filter>
  <mask id="mark"><image xlink:href="${maskURI}" x="${(256-width)/2}" y="${(256-height)/2-2}" width="${width}" height="${height}" filter="url(#ink)"/></mask></defs>
  <rect x="3" y="3" width="250" height="250" rx="54" fill="url(#sky)" stroke="#78928b" stroke-width="5"/>
  <rect width="256" height="256" fill="#fff5dc" mask="url(#mark)"/></svg>`;
  return sharp(Buffer.from(svg)).resize(size,size).png().toBuffer();
}
const sizes = [16,32,48,64];
const frames = await Promise.all(sizes.map(badge));
const header = Buffer.alloc(6 + sizes.length * 16);
header.writeUInt16LE(1,2); header.writeUInt16LE(sizes.length,4);
let offset = header.length;
frames.forEach((png,i) => {
  const p = 6 + i * 16;
  header[p] = header[p+1] = sizes[i]; header.writeUInt16LE(1,p+4); header.writeUInt16LE(32,p+6);
  header.writeUInt32LE(png.length,p+8); header.writeUInt32LE(offset,p+12); offset += png.length;
});
await writeFile(new URL('favicon.ico',root),Buffer.concat([header,...frames]));
await writeFile(new URL('tjl-touch.png',root),await badge(180));
