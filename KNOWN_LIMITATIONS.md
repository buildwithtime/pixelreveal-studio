# Known Limitations — PixelReveal Studio v1.0.0

1. **Browser Video Encoding Compatibility**
   - Native frame-accurate **MP4 (H.264 + AAC-LC)** export requires browser **WebCodecs** (`VideoEncoder` + `AudioEncoder`), supported in modern desktop Chromium browsers (Chrome, Edge, Brave, Arc).
   - Browsers without WebCodecs H.264 support automatically fall back to **`MediaRecorder`** (`captureStream(0)`), which relies on wall-clock frame pacing instead of microsecond timestamps — frame timing may drift under load, AAC muxing is unavailable in fallback mode, and output may be `.webm` instead of `.mp4`.
   - Convert fallback `.webm` files locally with FFmpeg:
     `ffmpeg -i input.webm -c:v libx264 -pix_fmt yuv420p -crf 18 -movflags +faststart output.mp4`

2. **Complex Indic/Arabic Script Width in Text Portrait `Max Likeness` Mode**
   - To preserve HarfBuzz/DirectWrite conjunct shaping, Devanagari and Arabic tokens are never split mid-syllable. For maximum micro-detail around eyes and lips on dense portraits, English/Latin single-letter tokens or higher `Rows` (`70–90`) achieve tighter resolution.

3. **3D Creative Experiences Use Canvas2D Projection (Not Three.js/WebGL)**
   - To maintain minimal dependencies (sole runtime dependency `mp4-muxer`) and deterministic WebCodecs capture, all 3D Creative Experiences use z-sorted Canvas2D perspective projection rather than Three.js/R3F.

4. **System Fonts for All 12 Unicode Scripts**
   - Zero external webfonts are fetched (100% offline/private). On Linux systems without Noto fonts installed (`fonts-noto-core`, `fonts-noto-cjk`), unsupported glyphs are detected and safely omitted with a warning rather than rendering empty boxes.

5. **Deprecated Upstream Notice on `mp4-muxer@5.2.2`**
   - `npm ci` logs an upstream deprecation notice recommending migration to `mediabunny`. `mp4-muxer@5.2.2` (MIT) remains stable with `0` vulnerabilities and is retained for `v1.0.0`.

6. **Hardware vs. Software WebGL2 Performance**
   - Automated headless verification ran on SwiftShader CPU-emulated WebGL2. On real desktop/laptop GPUs, rendering and export are substantially faster. For older integrated GPUs, use **Glow Quality: Fast** or **Off**.

7. **Clipboard API Permissions (`Copy ASCII`)**
   - `navigator.clipboard.writeText()` requires a secure origin (`http://127.0.0.1`, `localhost`, or `https://`) and focused window. Restricted environments fall back gracefully with a prompt to use **Save TXT**.

8. **PWA Service Worker Scope**
   - `public/manifest.webmanifest` and `public/icon.svg` enable standalone desktop installation via Chrome/Edge. No runtime service worker is registered in `v1.0.0` to avoid stale-cache confusion during local updates.

9. **Session Persistence (By Design)**
   - Uploaded photographs and audio files are intentionally **never** persisted to `localStorage`, `IndexedDB`, cookies, or JSON recipes. Closing the tab or clicking **Clear Session** permanently discards them.
