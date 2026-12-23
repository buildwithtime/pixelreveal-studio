# Third-Party Dependencies & Concept Attribution

The original **PixelReveal Studio** source code is licensed under the [MIT License](LICENSE). This file separates third-party packages and conceptual references from original code.

## Third-Party Packages (via npm, not vendored)

1. **`mp4-muxer`** (`^5.2.2`, runtime dependency)
   - **License:** MIT
   - **Copyright:** Copyright (c) 2023 Vanilagy
   - **Source:** https://github.com/Vanilagy/mp4-muxer

2. **`vite`** (`^6.3.5`, resolved `6.4.6`, build/dev dependency)
   - **License:** MIT
   - **Source:** https://github.com/vitejs/vite

3. **`typescript`** (`^5.8.3`, resolved `5.9.3`, build/dev dependency — compiler only, not bundled at runtime)
   - **License:** Apache-2.0
   - **Source:** https://github.com/microsoft/TypeScript

## Concept Attribution (Zero Code Copied)

No source code, fonts, or media assets were copied from reference repositories. High-level creative concepts were independently studied and reimplemented in original TypeScript; see [RESEARCH.md](RESEARCH.md) for the complete audit:

- `avishek-coding/Ascii-Pixel` — concept only (cell aspect ratio correction)
- `CameronFoxly/Ascii-Motion` — concept only (local-first editor/export layout)
- `collidingScopes/ascii` — concept only (WebCodecs + `mp4-muxer` decision)
- `sister-software/asciify` — concept only (WebGL2 glyph atlas & Canvas2D fallback)
- `jjanousek/dither_app` — concept only (ordered dithering & tonal controls)
- `Argupta99/creative-code-reels` (credits `@arpita_techai`) — concept inspiration for multilingual text portraits and the 12 Creative Experiences (100% original TypeScript implementations; zero external AI images or copied source code)
