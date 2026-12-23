# Changelog

All notable changes to **PixelReveal Studio** are documented in this file.

## [1.1.0] — 2026-12-23

### Added
- **Krishna Divine Motion (`krishna-divine-motion`):** Pure ASCII-forever recreation preserving the character composition completely still (`0.00%` drift on face, crown, jewellery, clothing, raised hand, ring, and cosmic background) while independently animating the **Mor Pankh** (cantilever sway, tip flutter, iridescent shimmer) and **Sudarshan Chakra** (continuous spinning ASCII spokes/blades, golden glow, controlled light trails) with exact integer-cycle seamless looping (`t=0 === t=1`).
- **Krishna: The Divine Journey (`krishna-divine-journey`):** 9-scene continuous cinematic ASCII storytelling experience (*The Universe → Earth Formation → Zoom into India → Journey to Vrindavan → Krishna's Childhood → The Demon Encounter → Divine Transformation → Final Krishna Revelation → Divine Finale*) with normalized camera/transition timeline, recognizable India/Sri Lanka tricolor ASCII map with Vrindavan beacon, and seamless handoff to `krishna-divine-motion`.
- **Independent Controls & Original Aspect Preservation:** Dedicated Mor Pankh and Sudarshan Chakra toggles/sliders plus optional `customOutputDims` pixel-space crop mapping in `ImageProcessingEngine` so `1280×1024`, `1280×960`, `9:16`, and `16:9` export accurately without vertical cropping.
- **Automated Tests:** Expanded test suite to `12 / 12` covering region isolation, stem anchor stability, seamless loops, independent toggles, continuous 9-scene timeline coverage (zero dark gaps), and India/Vrindavan geography.

## [1.0.0] — 2026-12-23

First public release of **PixelReveal Studio** unifying ASCII Portrait, High-Fidelity Text Portrait, and 12 Creative Experiences.

### Added
- **Unified 3-Mode Creation Switcher:** `ASCII Portrait`, `Text Portrait`, and `Creative Experiences`.
- **High-Fidelity Text Portrait Studio:**
  - Sobel edge/gradient saliency map (`computeSobelEdgeMap`), unsharp feature emphasis, and multi-scale adaptive placement preserving eyes, eyebrows, nose, lips, jawline, and hairline.
  - Priority modes: `Max Likeness`, `Balanced`, and `Readable`.
  - 12 Unicode languages (`en`, `hi`, `sa`, `es`, `fr`, `de`, `ja`, `ko`, `ar` RTL, `bn`, `ta`, `te`), 5 phrase collections, custom phrase editor, mixed-language mode, and `.notdef` missing-glyph detection.
  - Typography & portrait controls (`Min/Max px`, `Weight`, `Letter`, `Line`, `Tilt°`, `Facial`, `Likeness`, `Edge Preservation`, `2× Supersample`).
  - 6 deterministic text animations (`Love Letter Reveal`, `Floating Words`, `Color Reveal`, `Particle Text`, `Word Rain`, `Heartbeat Text`).
  - Separate media-free recipe schema (`pixelreveal-text-recipe/v1`).
- **12 Original Creative Experiences** (zero external AI media, zero extra runtime deps):
  - `love-letter-portrait`, `sorry-portrait` (with interactive hover colour brush), `christmas-tree-sentences`, `i-miss-you-universe`, `love-words-flower`, `love-heart-td`, `sorry-teddy`, `particle-rose-bouquet`, `code-sakura`, `her-garden`, `one-tree-four-seasons`, and `krishna-beats`.
  - Category filters, palette presets, season selector, orbit/particle controls, beat reactivity, footer messages, PNG/MP4/dual-aspect exports, and `pixelreveal-experience-recipe/v1` recipes.
- **Complete Public Release Documentation Suite:** `README.md`, `LICENSE`, `INSTALLATION.md`, `USER_GUIDE.md`, `DEVELOPER_GUIDE.md`, `ARCHITECTURE.md`, `PRIVACY.md`, `SECURITY.md`, `TROUBLESHOOTING.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `CHANGELOG.md`, `RELEASE_NOTES.md`, `KNOWN_LIMITATIONS.md`, `RESEARCH.md`, and `QA_REPORT.md`, plus showcase screenshots in `docs/screenshots/`.

### Changed & Optimized
- Replaced per-glyph `ctx.shadowBlur` software blurs inside live preview text/experience loops with GPU-friendly luminance boosts and upright cached glyphs on orbiting word rings (`love-words-flower` `17.3 → 60.0 FPS`, Text Portrait `Max Likeness` `37.8 → 60.0 FPS`, `love-letter-portrait` `19.7 → 44–49 FPS`).
- Added global caching for `detectMissingGlyphs()` and **O(1) summed-area tables (integral images)** in `TextPortraitEngine` (slider reprocess `186.8 → 97.9 ms`).
- Reserved automatic supersampling for offline PNG snapshots, MP4 exports, and lighter live word counts.
- Defaulted live preview glow quality to `Fast` (1-tap halo; `High` still toggleable).
- Dirty-gated `#overlayCanvas` so inactive overlays avoid redundant per-frame clears.
- Raised export duration clamp to `60s` and aligned timeline scaling proportionally across `5s / 10s / 15s / 30s` with zero premature static holds.

### Fixed
- Fixed startup initialization order where `setGlowQuality` was called before `PreviewEngine` construction.
- Tightened Text Portrait `Max Likeness` micro-token placement so wide Devanagari/Japanese phrases do not smear across facial features.
- Improved `sorry-teddy` silhouette clarity with compact apology tokens, plush underlay, and top-layered muzzle/eyes/smile.
- Enhanced `love-words-flower` fullness with translucent layered rose petal cups over the mirror reflection.

## [1.0.0-rc.1] — 2026-12-23

- Release candidate completing Phases 1–4 of ASCII Portrait Studio: `WebGL2AsciiRenderer` + `Canvas2DAsciiRenderer` fallback, 6 ASCII animation presets × 6 reveal directions, 6 Quick Studio Looks, 8 character ramps, 7 colour modes, local background audio + 30 Hz beat reactivity + AAC-LC muxing, monospace title overlays, dual-aspect (`9:16` + `16:9`) MP4 export with cancel, clipboard paste (`Ctrl+V`), PNG/TXT/clipboard export, `pixelreveal-recipe/v1` JSON recipes, keyboard shortcuts, and PWA manifest.
