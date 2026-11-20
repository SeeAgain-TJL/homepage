# Hero media

## Seceda cloud sea (current homepage)

- Footage: https://www.pexels.com/video/15708456/ (https://www.pexels.com/license/).
- Cinemagraph: the rock, grass and trail are a responsive WebP plate (up to the original 3840 × 2160). A silent, independently decoded weather pass uses forward footage from the same take. A feathered static holdout protects the terrain. Different areas of cloud replenish at different times; there is no full-frame optical-flow morph, playback reversal or automatic camera zoom.
- The weather pass is 192 frames at the source cadence (24000/1001 fps): 1600 × 900 wide, 768 × 1152 portrait. The two pictures share one photo URL; only one weather file is fetched. The photo stays visible until the entire silent clip is local and decoded frames are arriving. Reduced-motion, save-data and 2G visitors get the still without a media download.
- To regenerate from the licensed master: `node scripts/prepare-seceda-cloud.mjs <original-4k.mp4> [ffmpeg executable]`. The offline authoring step needs Python, NumPy and OpenCV; set `PYTHON` to the interpreter. Production requires no encoder, database or backend.
- The English opening uses self-hosted Instrument Serif regular and italic (https://github.com/google/fonts/tree/main/ofl/instrumentserif). Its SIL Open Font License is in `public/fonts/instrument-serif-OFL.txt`.
- The transparent TJL mark is extracted from the owner-supplied mountain monogram. The supplied AI layout was used as art direction, not baked into the landscape.
- Manrope is bundled by Fontsource. Its SIL Open Font License is in `public/fonts/manrope-OFL.txt`.
- The Chinese signoff uses a self-hosted Noto Serif SC subset with Simplified Chinese punctuation; its SIL Open Font License is in `public/fonts/noto-serif-sc-OFL.txt`.
