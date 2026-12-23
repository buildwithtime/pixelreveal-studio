# Release Notes — PixelReveal Studio v1.0.0

**Version:** `v1.0.0`  
**Release Date:** 2026-12-23  
**License:** MIT (original source; third-party notices in [LICENSE](LICENSE))  
**Repository:** https://github.com/buildwithtime/pixelreveal-studio

## Overview

**PixelReveal Studio `v1.0.0`** is the first public release of a 100% local-first creative studio unifying:

1. **ASCII Portrait Studio** (WebGL2 instanced GPU renderer + Canvas2D fallback, 6 presets, 6 studio looks, 8 charsets)
2. **High-Fidelity Text Portrait Studio** (Sobel edge saliency, integral-image sampling, `Max Likeness` / `Balanced` / `Readable` priorities, 12 Unicode languages, 6 text animations, export supersampling)
3. **12 Original Creative Experiences** (`love-letter-portrait`, `sorry-portrait`, `christmas-tree-sentences`, `i-miss-you-universe`, `love-words-flower`, `love-heart-td`, `sorry-teddy`, `particle-rose-bouquet`, `code-sakura`, `her-garden`, `one-tree-four-seasons`, and procedural `krishna-beats`)

Every visual frame is generated strictly from ASCII characters, Unicode typography, or procedural vector/particle geometry — **uploaded photographs are never drawn directly onto preview or exported frames**.

## Key Highlights in `v1.0.0`

- **60 FPS Live Performance Tuning:** Eliminated per-glyph `ctx.shadowBlur` software blurs and rotated HarfBuzz cache thrashing (`love-words-flower` `17.3 → 60.0 FPS`, Text Portrait `Max Likeness` `37.8 → 60.0 FPS`), cached Unicode glyph checks globally, added O(1) integral-image sampling, and defaulted live glow to `Fast`.
- **Deterministic Video Export:** Frame-accurate **H.264 + AAC MP4** (`1080×1920` 9:16 and `1920×1080` 16:9, 24/30/60 FPS, `faststart`) via WebCodecs + `mp4-muxer`, plus sequential **Export Both (9:16 + 16:9)** batch export with cancel.
- **Audio & Overlays:** Local audio decode, waveform preview, trim/fade/mute, 30 Hz RMS beat-reactive glow, muxed 48 kHz stereo AAC-LC, and optional monospace title/handle overlays.
- **Portable Media-Free Recipes:** Backward-compatible `pixelreveal-recipe/v1`, `pixelreveal-text-recipe/v1`, and `pixelreveal-experience-recipe/v1` JSON recipes containing zero photos or audio.
- **Strict Local-First Privacy:** Zero uploads, zero accounts, zero external CDNs, zero persistent storage of media, and one-click **Clear Session** purge.

## Verification Summary

- `npm ci`: `0 vulnerabilities` (18 packages)
- `npm run typecheck`: `0 errors`
- `npm test`: `10 / 10` passed
- `npm run build`: clean production bundle (`dist/assets/index-BHEOBVsx.js`, `221.81 kB` / `66.44 kB` gzipped)
- Real MP4 exports decoded & box-verified (`1080×1920` and `1920×1080`, `30 fps`, `H.264 + AAC`, `faststart`)
- Security & privacy audit: zero secrets, zero `.env` files, zero private media committed

## Quick Install

```bash
git clone https://github.com/buildwithtime/pixelreveal-studio.git
cd pixelreveal-studio
npm ci
npm run dev
# Open http://127.0.0.1:5173 in Chrome or Edge
```

See [INSTALLATION.md](INSTALLATION.md), [USER_GUIDE.md](USER_GUIDE.md), and [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md).
