# Privacy Policy — PixelReveal Studio

**Effective Version:** `v1.0.0`  
**Core Rule:** Your photographs, audio files, and custom text never leave your device.

## 1. Local-First Processing

PixelReveal Studio executes **100% client-side** inside your browser:
- No backend server is required or contacted during normal use.
- No photographs, audio files, or generated videos are uploaded to external servers, CDNs, or cloud APIs.
- No accounts, sign-ins, cookies, analytics, or telemetry scripts are included.

## 2. Media Retention & Browser Storage

- Uploaded images (`JPG`, `JPEG`, `PNG`, `WEBP`) and audio files (`MP3`, `WAV`, `M4A`, `OGG`, `AAC`, `WEBM`) live strictly in **volatile RAM** for the duration of your browser session.
- PixelReveal Studio writes **zero** entries to `localStorage`, `sessionStorage`, `IndexedDB`, or browser cookies.
- Closing the browser tab permanently discards all uploaded media and generated buffers.

## 3. Clear Session Control

Clicking **Clear Session** in the header immediately:
1. Closes and releases the active source `ImageBitmap` and offscreen sampling canvas.
2. Drops the decoded `AudioBuffer`, stops preview audio, and clears waveform data.
3. Empties generated `AsciiCellGrid` and `TextPortraitGrid` buffers.
4. Clears the WebGL2 and Canvas2D framebuffers.

## 4. JSON Recipes

Saved `.json` recipe files (`pixelreveal-recipe/v1`, `pixelreveal-text-recipe/v1`, `pixelreveal-experience-recipe/v1`) contain **configuration settings only** (sliders, preset names, palette choices, overlay text, and phrases you explicitly type). They **never** include uploaded photographs, image data URLs, or audio bytes.

## 5. Exports (PNG / TXT / MP4)

All PNG snapshots, TXT files, and MP4/WebM videos are encoded locally in your browser and saved directly to your device's Downloads folder. Neither raw photographs nor metadata (EXIF) from the source image are embedded in exported frames.
