# Troubleshooting Guide — PixelReveal Studio

## Installation & Build

- **`npm ci` fails with `EPERM: unlink ... esbuild.exe` (Windows):**  
  An earlier `npm run dev` or `npm run preview` process is still running. Stop it (`Ctrl+C`) and re-run `npm ci`.
- **`npm test` says `--experimental-strip-types` is unknown:**  
  Install Node.js `v22+` (LTS). The build and dev server work on Node `v20+`, while running `.ts` unit tests directly uses Node 22's native type-stripping flag.

## Rendering & Performance

- **Preview feels slow on a laptop or older integrated GPU:**
  1. Keep **Glow Quality** set to **Fast** (default) or **Off**.
  2. In **ASCII Portrait**, lower **Detail (Columns)** from `108` to `72–90`.
  3. In **Text Portrait**, switch **Portrait Priority** to **Balanced** or lower **Rows** below `50`.
  4. In **Creative Experiences**, lower the **Particles** slider (`0.4–0.8×`).
- **WebGL2 unavailable or black canvas:**  
  Click the **WebGL2 GPU** badge in the top bar to switch to **Canvas2D Fallback**. Also ensure hardware acceleration is enabled in your browser settings (`chrome://settings/system`).
- **Opening `dist/index.html` directly shows a blank page:**  
  Serve `dist/` over HTTP (e.g. `npm run preview` or `python -m http.server 4173 --bind 127.0.0.1 --directory dist`). ES modules and WebCodecs do not run on `file://`.

## Unicode & Text Portrait Fonts

- **Warning: "Font missing glyph(s)" in Text Portrait:**  
  Your OS is missing fonts for one of the selected scripts. On Linux, install Noto fonts:
  ```bash
  sudo apt install fonts-noto-core fonts-noto-cjk
  ```
  Unsupported characters are automatically omitted so blank tofu boxes never render.
- **Eyes or lips look less sharp in `Max Likeness` mode with Devanagari/Arabic:**  
  Because complex Indic/Arabic conjuncts cannot be split mid-syllable without breaking shaping, try selecting **English** (single-letter micro-tokens) or raising **Rows** (`70–90`) and **Edge Preservation** (`80–95%`).

## Video Export & Audio

- **Export outputs `.webm` instead of `.mp4` or lacks audio:**  
  Your browser does not expose **WebCodecs H.264 / AAC** (`VideoEncoder` / `AudioEncoder`). Use desktop **Chrome**, **Edge**, or **Brave** for native MP4 (H.264 + AAC), or transcode locally:
  ```bash
  ffmpeg -i input.webm -c:v libx264 -pix_fmt yuv420p -crf 18 -movflags +faststart output.mp4
  ```
- **Audio does not play in live preview:**  
  Browsers require a user gesture before audio playback. Click **Play** (or **Restart**) once after uploading an audio track, and confirm **Mute** is unchecked and **Volume** > `0%`.
- **No sound in exported MP4:**  
  Verify **Volume** > `0%` and check the encoder badge in Section 4 says `H.264 + AAC`.

## Clipboard & Recipes

- **`Copy ASCII` shows "Clipboard unavailable — use Save TXT instead.":**  
  Your browser blocked clipboard access (insecure origin or unfocused window). Use `http://127.0.0.1` / `http://localhost` or click **Save TXT**.
- **"Invalid recipe file":**  
  Ensure the file is an exported PixelReveal Studio `.json` recipe (`pixelreveal-recipe/v1`, `pixelreveal-text-recipe/v1`, or `pixelreveal-experience-recipe/v1`).
