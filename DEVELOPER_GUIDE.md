# Developer Guide — PixelReveal Studio

## Project Setup

```bash
git clone https://github.com/buildwithtime/pixelreveal-studio.git
cd pixelreveal-studio
npm ci
npm run dev          # http://127.0.0.1:5173
```

## Scripts

| Command | Action |
| --- | --- |
| `npm run dev` | Start Vite dev server on `127.0.0.1:5173` |
| `npm run typecheck` | Strict TypeScript check (`tsc --noEmit`) |
| `npm test` | Run unit tests via Node native test runner (`node --experimental-strip-types --test tests/*.test.ts`) |
| `npm run build` | Typecheck + Vite production build into `dist/` |
| `npm run preview` | Serve `dist/` locally on `127.0.0.1:4173` |

## Folder Structure

```text
pixelreveal-studio/
├── index.html                        # 3-mode studio shell & controls markup
├── package.json                      # Scripts & minimal dependencies (mp4-muxer only)
├── tsconfig.json                     # Strict TypeScript config (allowImportingTsExtensions)
├── vite.config.ts                    # Vite bundling config
├── public/
│   ├── icon.svg                      # Standalone app icon
│   └── manifest.webmanifest          # PWA manifest
├── docs/screenshots/                 # Synthetic-demo UI screenshots for README
├── src/
│   ├── main.ts                       # Application controller & DOM bindings
│   ├── style.css                     # Dark studio theme & responsive layout
│   ├── types.ts                      # Shared types, presets, recipes & color helpers
│   ├── data/
│   │   └── textPhrases.ts            # 12 languages × 5 collections + system font stacks
│   ├── engines/
│   │   ├── ImageProcessingEngine.ts  # Local decode, aspect crop, tone/edge, AsciiCellGrid
│   │   ├── GlyphAtlas.ts             # Packed monospace glyph sprite atlas
│   │   ├── AsciiRenderer.ts          # WebGL2 instanced renderer + Canvas2D fallback
│   │   ├── AnimationEngine.ts        # 6 deterministic ASCII animation presets
│   │   ├── TextPortraitEngine.ts     # Sobel saliency, integral sampling & adaptive token placement
│   │   ├── TextPortraitAnimationEngine.ts # 6 deterministic text animations
│   │   ├── TextPortraitRenderer.ts   # HarfBuzz/DirectWrite Canvas2D renderer + export supersampling
│   │   ├── AudioEngine.ts            # Local audio decode, RMS beat bins, AAC-LC encoder
│   │   ├── PreviewEngine.ts          # Shared RAF loop, 3 stacked canvases, overlay & PNG snapshot
│   │   └── VideoExportEngine.ts      # WebCodecs H.264 + AAC mp4-muxer + MediaRecorder fallback
│   ├── experiences/
│   │   ├── types.ts                  # CreativeExperienceContext, palettes & easing helpers
│   │   ├── projection.ts             # 3D perspective projection, rotation, stars, hearts & footer
│   │   ├── portraits.ts              # love-letter-portrait & sorry-portrait
│   │   ├── natureTrees.ts            # christmas-tree-sentences, code-sakura, one-tree-four-seasons
│   │   ├── cosmicHearts.ts           # i-miss-you-universe, love-heart-td, sorry-teddy
│   │   ├── botanicals.ts             # love-words-flower, particle-rose-bouquet, her-garden
│   │   ├── krishnaBeats.ts           # krishna-beats (procedural + beat sync)
│   │   └── registry.ts               # Central dispatcher for all 12 experiences
│   └── utils/
│       ├── recipe.ts                 # Media-free JSON recipe serializers & parser
│       ├── samplePortrait.ts         # Procedural demo portrait generator
│       └── titleOverlay.ts           # Monospace title/handle card renderer
└── tests/
    └── core.test.ts                  # Automated unit tests
```

## Key Engineering Rules

1. **Zero photo leakage:** Renderers (`WebGL2AsciiRenderer`, `Canvas2DAsciiRenderer`, `TextPortraitRenderer`, and all `src/experiences/*`) must **never** accept `HTMLImageElement`, `ImageBitmap`, or raw photo URLs.
2. **Deterministic evaluation:** Every animation and Creative Experience must compute frame state purely from normalized `t ∈ [0..1]` (`normTime = t * REFERENCE_DURATION_SEC`). Never accumulate mutable frame-to-frame particle velocity inside render calls — preview, timeline scrubbing, PNG snapshots, and MP4 exports must remain bit-consistent.
3. **Avoid per-glyph `ctx.shadowBlur` & continuously rotated HarfBuzz text in live loops:** Both bypass Chromium's GPU glyph atlas cache and tank FPS. Use luminance color boosts and upright cached glyphs instead.
4. **Zero extra runtime dependencies** unless strictly necessary and license-audited.

## Adding a New Creative Experience

1. Add the new ID to `CreativeExperienceId` and a metadata entry to `CREATIVE_EXPERIENCES` in `src/types.ts`.
2. Create a pure function `(ec: CreativeExperienceContext) => void` inside the appropriate module in `src/experiences/` (or a new file). Ensure it handles both `9:16` (`1080×1920`) and `16:9` (`1920×1080`), scales cleanly with `ec.quality` (`off`/`fast`/`high`), and renders finite geometry for all `t ∈ [0..1]`.
3. Register the function in `EXPERIENCE_RENDERERS` inside `src/experiences/registry.ts`.
4. Add or run `tests/core.test.ts` — the test automatically iterates every entry in `CREATIVE_EXPERIENCES` across `9:16` and `16:9` at multiple timestamps.

## Testing & Verification

```bash
npm run typecheck
npm test
npm run build
```

Notice Node's native `--experimental-strip-types` runner requires `.ts` extensions on relative imports in any file imported by `tests/*.test.ts`.

## Contribution Workflow

See [CONTRIBUTING.md](CONTRIBUTING.md) for branching, commit conventions, and pull request checks.
