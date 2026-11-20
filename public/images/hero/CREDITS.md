# Hero media

## Seceda cloud sea (current homepage)

- Footage: https://www.pexels.com/video/15708456/ (https://www.pexels.com/license/).
- The silent 8-second cycle and matching WebP stills in `seceda/` are graded directly from the original 3840 × 2160 master. The physical wrap is source frame 215 → 216. Both sides of the three-second, motion-aligned blend are moving footage, not a held poster; reduced-motion visitors get only the poster. The grade deepens the midtones, cools the shadows, warms the highlights, and selectively softens yellow-green saturation so the meadow does not overpower the sky and rock.
- Video variants: 2560 × 1440 for standard desktop, 3840 × 2160 for wide or high-density desktop, and a dedicated 1080 × 1620 portrait crop for phones. Slow connections get the same edit at 1600 × 900 or 720 × 1080. One complete clip is buffered before the first play to avoid mid-shot network stalls. Reduced-motion and data-saver visitors do not download the film.
- To regenerate: `node scripts/prepare-seceda-cloud.mjs <original-4k.mp4> [ffmpeg executable]`. The offline compositor needs Python with NumPy and OpenCV; set `PYTHON` to its executable. No Python or FFmpeg is needed at runtime.
- The English opening uses self-hosted Instrument Serif regular and italic (https://github.com/google/fonts/tree/main/ofl/instrumentserif). Its SIL Open Font License is in `public/fonts/instrument-serif-OFL.txt`.
- The transparent TJL mark is extracted from the owner-supplied mountain monogram. The supplied AI layout was used as art direction, not baked into the landscape.
- Manrope is bundled by Fontsource. Its SIL Open Font License is in `public/fonts/manrope-OFL.txt`.
- The Chinese signoff uses a self-hosted Noto Serif SC subset with Simplified Chinese punctuation; its SIL Open Font License is in `public/fonts/noto-serif-sc-OFL.txt`.
