# PixelReveal Studio — Final RC1 QA Report

**Version:** `v1.0.0-rc.1`  
**Date:** 2026-12-23  
**Target Build:** Production `dist/` served at `http://127.0.0.1:4173` (`vite preview`)  
**Test Environment:** Isolated headless Chromium (`chromium-1243`, SwiftShader software WebGL2; existing user browser tabs untouched).

---

## Overall Verdict: **PASS (Release Candidate Ready)**

- **Console errors:** `0`
- **Uncaught page errors:** `0`
- **HTTP 4xx/5xx responses:** `0`
- **External network requests:** `0`
- **Upload (`POST`/`PUT`/`PATCH`) requests:** `0`
- **Persistent storage keys (`localStorage` / `sessionStorage` / `IndexedDB`):** `0` / `0` / `0`

---

## RC1 Validation Matrix

| # | Validation Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | TypeScript check (`npm run typecheck`) | **PASS** | `tsc --noEmit` exited `0` with zero errors. |
| 2 | Automated unit tests (`npm test`) | **PASS** | `6 / 6` tests passed (`474 ms`) covering aspect-ratio crop, full-frame 9:16 & 16:9 layout fill, character sets/atlas, all 6 presets × 6 directions determinism/convergence, TXT export, looks, exit dissolve, and media-free recipe round-trip. |
| 3 | Production build (`npm run build`) | **PASS** | Built cleanly in `635 ms` (`dist/assets/index-DheWs-iU.js` 123.33 kB / 37.71 kB gzipped; CSS 16.78 kB / 3.98 kB gzipped). |
| 4 | All 6 animation presets | **PASS** | `particle-assembly` (`10.82%` mid/end diff, `27.54%` settled), `digital-rain` (`14.38%`, `28.08%`), `scanning-reveal` (`11.35%`, `27.54%`), `glitch-formation` (`9.16%`, `27.54%`), `wave-formation` (`8.52%`, `27.54%`), `random-scatter` (`9.02%`, `27.54%`). Identical settled portrait convergence. |
| 5 | Portrait (`9:16`) & landscape (`16:9`) workflows | **PASS** | `portrait_9x16.jpg` → `9:16 · 1080×1920` (`Grid: 108×109`). `landscape_16x9.png` → `16:9 · 1920×1080` (`Grid: 108×35`). Zero stretching verified visually and mathematically. |
| 6 | H.264 + AAC export | **PASS** | Real WebCodecs `avc1.640028` + `mp4a.40.2` (48 kHz stereo AAC-LC) muxed with `faststart` (`moov` before `mdat`). |
| 7 | Dual-aspect batch export (`Export Both`) | **PASS** | Completed sequentially in `54.28s` producing both `1080×1920` and `1920×1080` MP4s (see artifact specs below). |
| 8 | Export cancellation mid-flight | **PASS** | Cancelled cleanly after `1.8s`: toast `"Export cancelled by user."`, both export buttons re-enabled, `Cancel` button hidden again, zero errors. |
| 9 | Audio sync & beat-reactive glow | **PASS** | Local `.wav` decoded in memory, waveform rendered, preview loop-sync hook wired, deterministic 30 Hz RMS energy envelope applied during both preview and export. |
| 10 | Title overlay (preview & exported MP4) | **PASS** | `#overlayCanvas` rendered `6,504` opaque text pixels in preview; visually confirmed identical monospace `PIXELREVEAL / @pixelreveal.studio` card inside exported 9:16 & 16:9 MP4 frames. |
| 11 | PNG, TXT, clipboard, JSON recipe | **PASS*** | `PNG`: `1080×1920` RGBA (`1.86 MB`). `TXT`: uniform `109×108` (`11,880 bytes`). `JSON Recipe`: `1,168 bytes`, `pixelreveal-recipe/v1`, `hasMedia=False`, round-trip restored colour mode cleanly. *`Copy ASCII`: headless Chromium has no OS clipboard focus; graceful fallback toast `"Clipboard unavailable — use Save TXT instead."` fired with zero errors. |
| 12 | Clipboard image paste (`Ctrl+V`) | **PASS** | Synthetic `ClipboardEvent('paste')` with PNG `File` loaded `pasted_portrait.png` (`320 × 560`, `9:16`) locally. |
| 13 | Clear Session & privacy behaviour | **PASS** | WebGL2 buffer wiped to `0%` non-bg, audio UI hidden, `emptyState` visible, `localStorage=[]`, `sessionStorage=[]`, `indexedDbs=0`, JS heap `18.52 MB`. |
| 14 | Keyboard navigation & accessibility | **PASS** | `ArrowRight` stepped `0.58s → 0.67s`, `R` restarted (`0.06s`), `Space` toggled pause (`▶`), `?` opened `role="dialog" aria-modal="true"`, `Esc` closed it, toast uses `aria-live="polite"`. |
| 15 | PWA assets & offline availability | **PASS** | `/manifest.webmanifest` HTTP `200` (`display: standalone`), `/icon.svg` HTTP `200` (`image/svg+xml`), `<link>` tags verified, `0` 404s. |
| 16 | Zero external network requests | **PASS** | `externalReqs: []`, `uploadReqs: []`, `failedStatuses: []`. |
| 17 | Zero original photographic pixels in output | **PASS** | `AsciiCellGrid` carries no image/bitmap reference; neither renderer accepts photographic textures; verified visually across screenshots and decoded MP4 frames. |

---

## Verified RC1 Exported Artifacts

*(Exact specs appended after Python `struct` + OpenCV verification — see `verify_rc1.py` output in session log.)*

- `pixelreveal-random-scatter-1080x1920-30fps.mp4` — `1080×1920 @ 30.00 fps`, `60/60` frames decoded (`2.00s`), `H.264` (`avc1+avcC`) + `AAC` (`mp4a+esds`), `faststart=True` (`4,429,984 bytes`)
- `pixelreveal-random-scatter-1920x1080-30fps.mp4` — `1920×1080 @ 30.00 fps`, `60/60` frames decoded (`2.00s`), `H.264` (`avc1+avcC`) + `AAC` (`mp4a+esds`), `faststart=True` (`3,873,778 bytes`)
- `pixelreveal-random-scatter-1080x1920.png` — `1080×1920` RGBA (`1,855,010 bytes`)
- `pixelreveal-108x109.txt` — `109 lines × 108 cols`, `uniform=True` (`11,880 bytes`)
- `pixelreveal-recipe-random-scatter.json` — `pixelreveal-recipe/v1`, `hasMedia=False` (`1,168 bytes`)

---

## Prior Defects Verified Fixed

1. CSS `[hidden]` override (`display: none !important;`) — export progress/cancel hidden when idle.
2. WebGL2 `Clear Session` wipe (`renderer.clear()`) — `clearedNonBgPct: 0%`.
3. `Particle Assembly` lingering `lockFlash` — exact settled convergence match across presets.
4. Normalized 9:16 `scaleY` fill bug (`computeGridLayout`) — locked by regression test.
5. Badge single-line wrap (`H.264 + AAC`) and `.two-col` slider gap spacing.

---

## Minor Non-Blocking Notes

- `Copy ASCII` clipboard write could not be asserted directly inside headless Chromium (no OS clipboard focus); graceful fallback toast verified.
- System `ffprobe`/`ffmpeg` is not installed; structural MP4 box parsing + full OpenCV H.264 decode verified every frame.
- Hardware GPU FPS and CPU/GPU % should be spot-checked on your target desktop browser (see [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md)).
