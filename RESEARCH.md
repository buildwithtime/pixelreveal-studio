# Repository Research & License Audit

Research conducted on 2026-12-23 prior to implementation. No repository code was blindly cloned or merged into PixelReveal Studio.

| Repository | Primary Stack | License | Key Technical Takeaways | Code Reuse Decision |
| --- | --- | --- | --- | --- |
| `avishek-coding/Ascii-Pixel` | Python, OpenCV, Pygame | **None detected** (all rights reserved) | Resizes frames to `COLS` with font aspect correction (`CELL_W / CELL_H`), maps grayscale intensity to `" .:-=+*#%@"`, tints glyphs with source RGB. | **No code copied.** Concept only (cell aspect ratio correction). |
| `CameronFoxly/Ascii-Motion` | TypeScript, React, Vite, Tailwind | **MIT** (`packages/core/`) + **Proprietary** (`packages/premium/`) | Monorepo separation of open core editor/timeline/export vs. cloud/auth features; frame-based animation and local export workflow (MP4, WebM, PNG, SVG, text). | **No code copied.** Avoided all proprietary/cloud patterns; kept local-first. |
| `collidingScopes/ascii` | JavaScript, HTML5 Canvas, `mp4-muxer` | **MIT** | Offscreen sampling canvas (`willReadFrequently: true`), luminance character gradients, highlights `MediaRecorder` frame-drop/desync issues — validating deterministic WebCodecs + `mp4-muxer` export. | **No code copied.** Adopted `mp4-muxer` (MIT npm package) for WebCodecs MP4 muxing. |
| `sister-software/asciify` | TypeScript, WebGL2, Canvas2D | **MIT** | Packed monospace glyph texture atlas, single GPU draw call rendering, proper `webglcontextlost`/`webglcontextrestored` handling, clean Canvas2D fallback when WebGL2 is unavailable. | **No code copied.** Original WebGL2 instanced-quad renderer built so every character animates independently. |
| `jjanousek/dither_app` | Vanilla ES Modules, Canvas | **None detected** (all rights reserved) | Zero-dependency local-first studio design, layered adjustments/post-FX/animation stack, structural ASCII & ordered dithering ideas. | **No code copied.** Independent original implementation. |
| `Argupta99/creative-code-reels` | HTML, Canvas 2D, Three.js, React/R3F, Python/Pygame/OpenCV | **None detected** (all rights reserved; READMEs credit `@arpita_techai`) | High-level creative concepts across all 12 projects (detailed audit table below). | **No code copied.** 100% original TypeScript implementations preserving attribution. |

## Complete Audit of `Argupta99/creative-code-reels` (All 12 Projects)

License audit confirmed **no repository-level `LICENSE` file** on `Argupta99/creative-code-reels` (all rights reserved; credits `@arpita_techai`). Zero source code, fonts, or external AI-generated images were copied. Every integrated experience below is an original, deterministic, local-first TypeScript implementation built with zero extra runtime dependencies:

| # | Project Directory | Upstream Stack | Core Creative Concept | PixelReveal Studio Integration |
| --- | --- | --- | --- | --- |
| 1 | `love-letter-portrait` | Canvas 2D | Multilingual *"I love you"* photo portrait, B&W → colour reveal + floating words | `src/experiences/portraits.ts` (`love-letter-portrait`) — uses upgraded high-fidelity `TextPortraitEngine` + hover colour brush |
| 2 | `sorry-portrait` | Canvas 2D | Multilingual *"sorry"* photo portrait, B&W → crimson-rose colour reveal + beating *"please forgive me"* | `src/experiences/portraits.ts` (`sorry-portrait`) — uses upgraded high-fidelity `TextPortraitEngine` + hover brush + beating footer |
| 3 | `christmas-tree-sentences` | Three.js | 3D spiral tree drawn in multilingual sentences, twinkling lights, gifts, snow, orbiting star | `src/experiences/natureTrees.ts` (`christmas-tree-sentences`) — perspective 3D Canvas2D projection, z-sorted |
| 4 | `i-miss-you-universe` | Three.js | Tilted 3D rings of orbiting *"I miss you"* phrases assembling around central sun | `src/experiences/cosmicHearts.ts` (`i-miss-you-universe`) — tilted 3D rings, inner faster, central glowing sun |
| 5 | `love-words-flower` | React + R3F | Multilingual *"I love you"* sentences forming bud → stem → layered bloom over mirror floor | `src/experiences/botanicals.ts` (`love-words-flower`) — layered petal word bloom + glossy reflection |
| 6 | `love-heart-td` | Three.js + GLSL | Wireframe bird streaks dissolving into a rotating 3D heart of multilingual love phrases | `src/experiences/cosmicHearts.ts` (`love-heart-td`) — volumetric parametric 3D heart + wing streaks + dust dissolve |
| 7 | `sorry-teddy` | Python + Pygame | *"FOR YOU"* apology letter unravelling row-by-row and knitting into a teddy holding a heart | `src/experiences/cosmicHearts.ts` (`sorry-teddy`) — procedural teddy silhouette knitted from apology phrases + pulsing heart |
| 8 | `particle-rose-bouquet` | Vite + Canvas/3D | Dome bouquet of particle roses unfolding bud → bloom with curved stems & leaves | `src/experiences/botanicals.ts` (`particle-rose-bouquet`) — phyllotaxis golden-angle particle roses + ribbon bow |
| 9 | `code-sakura` | Three.js | 4-stage sakura tree: glowing skeleton → sculpted wood → blossoms → falling petals | `src/experiences/natureTrees.ts` (`code-sakura`) — procedural recursive 3D tree + 4-stage morph |
| 10 | `her-garden` | React + R3F | Valley of multi-species glowing flowers, golden hour → sunset → moonlit night + fireflies | `src/experiences/botanicals.ts` (`her-garden`) — multi-mood sky + glowing valley + firefly heart + *"for you"* |
| 11 | `one-tree-four-seasons` | Three.js | Single tree morphing via upward light wave across Spring, Summer, Autumn, Winter | `src/experiences/natureTrees.ts` (`one-tree-four-seasons`) — full 4-season cycle or locked season mode |
| 12 | `krishna-beats` | Python + OpenCV + AI images | Beat-synced radiant window, rising silhouette, shockwave, golden embers, Hindi particles | `src/experiences/krishnaBeats.ts` (`krishna-beats`) — 100% procedural (zero external AI images/cloud media) + optional local audio beat sync |

## Architectural Choices Informed by Research

1. **Pure GPU-Instanced Glyph Rendering (`WebGL2AsciiRenderer`)**: Unlike a static fullscreen fragment shader (`asciify`), PixelReveal Studio requires independent per-character motion, scaling, rotation, glyph scrambling, and glow trails. A single `gl.drawArraysInstanced` call drawing textured quads from a crisp monospace `GlyphAtlas` delivers 60 FPS preview and deterministic 1080×1920 / 1920×1080 export with zero per-frame photo sampling.
2. **Automatic Canvas2D Fallback (`Canvas2DAsciiRenderer`)**: Ensures compatibility where WebGL2 is unavailable or disabled, sharing the exact same `AnimationEngine` instance buffers.
3. **Zero Photo Leakage Guarantee**: Source images are sampled once into an offscreen `AsciiCellGrid` (colors + luminance + glyph index) inside `ImageProcessingEngine`. Neither `WebGL2AsciiRenderer` nor `Canvas2DAsciiRenderer` ever accepts or renders source image textures.
4. **Deterministic WebCodecs H.264 MP4 Export**: Uses `VideoEncoder` + `mp4-muxer` (MIT) with exact `frameIndex / fps` timestamps so exported videos have zero dropped frames and exact timing, with `MediaRecorder` fallback when WebCodecs is unavailable.
