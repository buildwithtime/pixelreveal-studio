# PixelReveal Studio (`v1.1.0`)

A local-first creative web studio that transforms uploaded photographs into detailed, colourful **ASCII Portraits**, high-clarity multilingual **Text Portraits**, and **14 animated Creative Experiences** — exporting crisp **PNG snapshots** and deterministic **H.264 + AAC MP4 videos** (`1080×1920` 9:16, `1920×1080` 16:9, or original image aspect ratio) directly in your browser.

> **Core Philosophy — ASCII & Typography Forever:** Uploaded photographs are **never** drawn directly into preview frames or exported videos. Images are sampled once in memory into pure character indices, RGB colours, luminance, and edge saliency maps.

[![License: MIT](https://img.shields.io/badge/License-MIT-cyan.svg)](LICENSE)
[![Version](https://img.shields.io/badge/Version-v1.1.0-indigo.svg)](RELEASE_NOTES.md)
[![Local-First](https://img.shields.io/badge/Privacy-100%25%20Local--First-emerald.svg)](PRIVACY.md)

## Screenshots

| ASCII Portrait Studio (`9:16`, WebGL2 GPU) | High-Fidelity Text Portrait (`Max Likeness`) |
| :---: | :---: |
| ![ASCII Portrait Studio](docs/screenshots/ascii-portrait-studio.png) | ![Text Portrait Studio](docs/screenshots/text-portrait-studio.png) |

| Creative Experience: Christmas Tree Sentences | Creative Experience: Krishna Beats |
| :---: | :---: |
| ![Christmas Tree Sentences](docs/screenshots/creative-christmas-tree.png) | ![Krishna Beats](docs/screenshots/creative-krishna-beats.png) |

![All 12 Creative Experiences Overview](docs/screenshots/creative-experiences-overview.png)

## Feature Overview

### 1. ASCII Portrait Studio
- **Inputs:** `JPG`, `JPEG`, `PNG`, `WEBP` via drag-and-drop, file picker, or `Ctrl+V` clipboard paste; EXIF orientation support; Smart Cover / Fit Contain framing with interactive focal pad and zoom/pan controls.
- **GPU Rendering:** Single-pass instanced `WebGL2AsciiRenderer` with automatic/manual `Canvas2DAsciiRenderer` fallback, packed monospace `GlyphAtlas`, and selectable Glow Quality (`Off` / `Fast` / `High`).
- **Styling:** 8 character ramps (incl. Detailed 70-char, Blocks, Cyber/Code, Minimal, Binary, Custom), 6 Quick Studio Looks (`True Color`, `Cyber Neon`, `Matrix`, `Amber CRT`, `Noir`, `Rose Glow`), 7 colour modes, Edge Detail Boost, 4×4 Bayer dithering, contrast/brightness/gamma/saturation, letter/line spacing, and background swatches.
- **6 Deterministic Animation Presets:** `Particle Assembly`, `Digital Rain`, `Scanning Reveal`, `Glitch Formation`, `Wave Formation`, and `Random Scatter` across 6 reveal directions with proportional duration scaling (`2–30s`), hold control, scramble intensity, and Seamless Exit Dissolve.

### 2. High-Fidelity Text Portrait Studio
- **Facial-Likeness Algorithm:** High-resolution Sobel edge/gradient saliency map, O(1) integral-image region sampling, unsharp feature sharpening, and multi-scale adaptive placement preserving eyes, eyebrows, nose, lips, jawline, and hairline.
- **Priority Modes:** `Max Likeness` | `Balanced` | `Readable`.
- **12 Unicode Languages:** English, Hindi, Sanskrit, Spanish, French, German, Japanese, Korean, Arabic (RTL), Bengali, Tamil, and Telugu — with mixed-language weaving and `.notdef` missing-glyph detection.
- **Full Typography & Portrait Controls:** Custom phrases/names, 5 predefined collections (`I LOVE YOU`, `I MISS YOU`, `SORRY`, `FOREVER`, `HAPPY BIRTHDAY`), min/max font size, weight, letter/word/line spacing, tilt rotation, orientation modes, facial detail, likeness, edge preservation, monochrome/duotone/sampled colour modes, and automatic export supersampling.
- **6 Text Animations:** `Love Letter Reveal`, `Floating Words`, `Color Reveal`, `Particle Text`, `Word Rain`, and `Heartbeat Text`.

### 3. 14 Creative Experiences
1. `Love Letter Portrait` — multilingual love portrait sweep + interactive hover colour brush
2. `Sorry Portrait` — crimson-rose apology portrait sweep + hover brush + beating `please forgive me` footer
3. `Christmas Tree Sentences` — 3D spiral tree in multilingual sentences, lights, gifts, snow, and star
4. `I Miss You Universe` — tilted 3D orbital rings around a luminous central sun
5. `Love Words Flower` — layered translucent rose/peony petal bloom over a glossy mirror floor
6. `Love Heart 3D` — wireframe bird streaks dissolving into a rotating 3D parametric heart
7. `Sorry Teddy` — `FOR YOU` letter knitting into a plush teddy silhouette holding a glowing heart
8. `Particle Rose Bouquet` — dome bouquet of golden-angle particle roses with arched stems & ribbon
9. `Code Sakura` — 4-stage sakura tree (wireframe skeleton → wood → blossoms → falling petals)
10. `Her Garden` — glowing flower valley transitioning golden hour → sunset → moonlit night + fireflies
11. `One Tree Four Seasons` — single tree cycling across Spring, Summer, Autumn, and Winter
12. `Krishna Beats` — 100% procedural beat-synced mandala, peacock-feather crown, bansuri silhouette, embers & Devanagari particles (zero external AI images)
13. `Krishna Divine Motion` — pure ASCII portrait preserving face, crown, jewellery & hand completely still while independently animating Mor Pankh sway/shimmer and spinning Sudarshan Chakra
14. `Krishna: The Divine Journey` — 9-scene continuous ASCII story (*Universe → Earth → India → Vrindavan → Childhood → Demon Encounter → Transformation → Portrait Revelation → Divine Finale*)

### 4. Audio, Overlays, Exports & Recipes
- **Local Background Audio:** `.mp3`, `.wav`, `.m4a`, `.ogg`, `.aac`, `.webm` decoded in memory; waveform preview, volume, trim offset, fade-in/out, mute, loop sync, deterministic 30 Hz RMS beat-reactive glow, and muxed **48 kHz stereo AAC-LC**.
- **Exports:** Frame-accurate **H.264 + AAC MP4** via WebCodecs + `mp4-muxer` (`9:16` `1080×1920` and `16:9` `1920×1080`, 24/30/60 FPS, `faststart`), **Export Both (9:16 + 16:9)** batch export with cancel, full-resolution **Save PNG**, **Save TXT**, and **Copy ASCII**.
- **Portable JSON Recipes:** `pixelreveal-recipe/v1`, `pixelreveal-text-recipe/v1`, and `pixelreveal-experience-recipe/v1` (strictly settings only — zero uploaded media).
- **Title / Handle Overlay:** Configurable monospace title card rendered identically across preview, PNG, and MP4 exports.

## Technology Stack

- **Language:** TypeScript (`^5.8.3`, strict mode)
- **Bundler:** Vite (`^6.3.5`)
- **Rendering:** WebGL2 (instanced quads + custom GLSL shaders) + Canvas2D (native HarfBuzz/DirectWrite Unicode shaping & fallback)
- **Video Encoding:** WebCodecs (`VideoEncoder` / `AudioEncoder`) + `mp4-muxer` (`^5.2.2`, MIT) + `MediaRecorder` fallback
- **Audio:** Web Audio API (`decodeAudioData`, `OfflineAudioContext`)
- **Testing:** Node.js built-in test runner (`node --experimental-strip-types --test`)

## Quick Start

**Prerequisites:** Node.js **20+** and npm **10+**.

```bash
git clone https://github.com/buildwithtime/pixelreveal-studio.git
cd pixelreveal-studio
npm ci
npm run dev
```

Open **`http://127.0.0.1:5173`** in Chrome, Edge, or Brave.

For a production build and local preview:

```bash
npm run typecheck
npm test
npm run build
npm run preview
# Open http://127.0.0.1:4173
```

## Supported Browsers

| Browser | Live Preview | MP4 (H.264 + AAC) Export | Notes |
| --- | :---: | :---: | --- |
| Google Chrome (desktop) | Full (WebGL2) | Native WebCodecs | Recommended |
| Microsoft Edge (desktop) | Full (WebGL2) | Native WebCodecs | Recommended |
| Brave / Arc / Chromium | Full (WebGL2) | Native WebCodecs | Recommended |
| Firefox | Full (WebGL2 / 2D) | `MediaRecorder` fallback | May export `.webm` |
| Safari | Partial / WebGL2 | `MediaRecorder` fallback | Depending on version |

## Documentation

| Document | Purpose |
| --- | --- |
| [INSTALLATION.md](INSTALLATION.md) | Windows, macOS, and Linux setup, build, and preview guide |
| [USER_GUIDE.md](USER_GUIDE.md) | Step-by-step guide for all 3 modes, audio, overlays, exports & recipes |
| [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) | Setup, codebase layout, testing, and adding new creative experiences |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System architecture, rendering pipelines, timing model & privacy guarantees |
| [PRIVACY.md](PRIVACY.md) | Zero-upload guarantee, memory lifecycle & Clear Session behavior |
| [SECURITY.md](SECURITY.md) | Threat model & vulnerability reporting |
| [TROUBLESHOOTING.md](TROUBLESHOOTING.md) | Common installation, GPU, export, and Unicode font fixes |
| [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) | Documented constraints & browser differences |
| [CHANGELOG.md](CHANGELOG.md) | Version history |
| [RELEASE_NOTES.md](RELEASE_NOTES.md) | `v1.0.0` release notes |
| [QA_REPORT.md](QA_REPORT.md) | Verification & automated test evidence |
| [RESEARCH.md](RESEARCH.md) | Reference repository research & license audit |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Contribution guidelines |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Community standards |

## Privacy Principles

- **100% client-side:** Zero external APIs, zero analytics, zero telemetry, zero cloud accounts.
- **Zero persistence:** Uploaded photos and audio live strictly in volatile browser memory — never in `localStorage`, `IndexedDB`, cookies, or JSON recipes.
- **Instant purge:** Click **Clear Session** to release all image bitmaps, audio buffers, and clear active canvases immediately.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before opening a pull request.

## License

Licensed under the [MIT License](LICENSE). Original PixelReveal Studio source code is MIT-licensed; third-party dependency notices (`mp4-muxer`, `vite`, `typescript`) and concept attributions are documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [RESEARCH.md](RESEARCH.md).
