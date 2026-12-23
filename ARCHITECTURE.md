# Architecture — PixelReveal Studio

PixelReveal Studio is structured as a modular, **zero-backend**, client-side rendering and video encoding pipeline built around one non-negotiable invariant: **raw uploaded photographs never enter rendering or export engines**.

## High-Level Data Flow

```text
  [ Local Image File / Clipboard ]          [ Local Audio File (Optional) ]
                 │                                         │
                 ▼                                         ▼
       ImageProcessingEngine                          AudioEngine
     (EXIF, crop, Sobel, tone,                  (decodeAudioData, 30 Hz
       4×4 Bayer dither)                         RMS beat energy bins)
        │              │                                   │
        ▼              ▼                                   │
  AsciiCellGrid   TextPortraitGrid                         │
  (pure data)       (pure data)                            │
        │              │                                   │
        ▼              ▼                                   ▼
  AnimationEngine  TextPortraitAnimEngine   CreativeExperienceRegistry (12 scenes)
        │              │                                   │
        └──────┬───────┴───────────────────────────────────┘
               ▼
   ┌────────────────────────────────────────────────────────────┐
   │  Live Preview (PreviewEngine)    │  Export (VideoExport)   │
   │  • #previewCanvas (WebGL2/2D)    │  • Offscreen 1080×1920  │
   │  • #textCanvas (Canvas2D)        │    or 1920×1080 canvas  │
   │  • #experienceCanvas (Canvas2D)  │  • WebCodecs H.264      │
   │  • #overlayCanvas (dirty-gated)  │  • Offline AAC-LC 48kHz │
   │  • requestAnimationFrame loop    │  • mp4-muxer faststart  │
   └────────────────────────────────────────────────────────────┘
```

## Core Design Decisions

### 1. Strict Separation of Sampling vs Rendering
- `ImageProcessingEngine` owns the only reference to `ImageBitmap` / offscreen source canvas.
- When **Clear Session** runs, `disposeSource()` closes bitmaps and clears canvases while `AudioEngine.clear()` drops decoded buffers.
- Downstream renderers receive only numeric arrays (`AsciiCellGrid`, `TextPortraitGrid`, `InstanceBuffer`, `TextWordState`).

### 2. Proportional Deterministic Timing Model
- Both `AnimationEngine` and `TextPortraitAnimationEngine` evaluate frames strictly from normalized progress `t ∈ [0..1]` scaled by `REFERENCE_DURATION_SEC` (`normTime = t * REFERENCE_DURATION_SEC`).
- Each particle/word uses `span = Math.max(..., 1.0 - delay)` so selecting `5s`, `10s`, `15s`, or `30s` smoothly scales the entire visual progression from `0%` to `100%` without early static holds.
- Identical `t` always yields identical frames across preview, timeline scrubbing, PNG snapshots, and MP4 exports.

### 3. Rendering Backends
- **ASCII Mode:** Single-pass instanced `WebGL2AsciiRenderer` drawing textured quads from a packed monospace `GlyphAtlas`, with `off` / `fast` (1-tap halo) / `high` (9-tap bloom) glow modes, `webglcontextlost` handling, and automatic/manual `Canvas2DAsciiRenderer` fallback.
- **Text Portrait Mode:** Native OS Canvas2D shaping (HarfBuzz / DirectWrite) for accurate Devanagari, Bengali, Tamil, Telugu, Arabic (RTL), Japanese, and Korean rendering. Uses **O(1) summed-area tables (integral images)** in `TextPortraitEngine` and cached glyph-support probes so slider updates stay responsive, plus automatic supersampling during PNG/MP4 exports.
- **Creative Experiences Mode:** Pure deterministic Canvas2D perspective 3D projection (`projection.ts`) with z-sorting, avoiding heavy WebGL/Three.js bundle overhead while delivering crisp `1080×1920` and `1920×1080` WebCodecs frame capture.

### 4. Performance Safeguards
- No `ctx.shadowBlur` inside high-count live preview text loops (avoids bypassing Skia's GPU glyph atlas).
- Upright cached glyphs on continuously orbiting text rings (`love-words-flower`).
- Cached `detectMissingGlyphs()` results globally (reuses a single `36×36` probe canvas).
- Dirty-gated `#overlayCanvas` so inactive overlays incur zero per-frame clears.
- WeakMap-cached `TextPortraitRenderer` instances inside portrait experiences.

### 5. Export Pipeline
- Primary path: **WebCodecs `VideoEncoder` (H.264) + `AudioEncoder` (48 kHz stereo AAC-LC)** muxed via **`mp4-muxer`** (`fastStart: 'in-memory'`) with exact microsecond timestamps (`frameIndex * 1_000_000 / fps`).
- Fallback path: **`MediaRecorder`** (`captureStream(0)`) for browsers without WebCodecs H.264.

### 6. Recipe Schemas (Zero Media)
- `pixelreveal-recipe/v1` — ASCII Portrait settings
- `pixelreveal-text-recipe/v1` — Text Portrait settings
- `pixelreveal-experience-recipe/v1` — Creative Experience settings

`parseAnyRecipe()` accepts all three schemas for backward compatibility.
