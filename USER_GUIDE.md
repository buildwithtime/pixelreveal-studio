# User Guide — PixelReveal Studio

PixelReveal Studio lets you create high-detail **ASCII Portraits**, multilingual **Text Portraits**, and **12 animated Creative Experiences** — all locally inside your browser with zero uploads.

---

## 1. Opening the Application

Launch PixelReveal Studio locally (`npm run dev` → `http://127.0.0.1:5173`, or `npm run preview` → `http://127.0.0.1:4173`). It loads with a built-in synthetic **Demo Neon Portrait** so you can explore every control immediately.

Use the **3-mode switcher** in the top bar:
- **ASCII Portrait** — classic & modern RGB ASCII character portraits
- **Text Portrait** — portraits constructed entirely from repeated multilingual words & phrases
- **Creative Experiences** — 12 curated animated visual scenes

---

## 2. Importing Photographs

All image processing happens strictly inside your browser memory:

- **Drag & drop** any `JPG`, `JPEG`, `PNG`, or `WEBP` anywhere onto the window
- Click the **Image Upload** dropzone to browse files
- Press **`Ctrl + V`** (`Cmd + V` on macOS) to paste an image straight from the clipboard
- Click **Demo** to reload the built-in synthetic neon portrait

Use **Output Aspect Ratio** (`9:16 Portrait · 1080×1920` or `16:9 Landscape · 1920×1080`), **Framing Mode** (`Smart Cover` or `Fit Contain`), and the **Focal Framing** pad/sliders to position faces without stretching or distorting aspect ratio.

---

## 3. ASCII Portrait Workflow

1. Select a **Quick Studio Look** (`True Color`, `Cyber Neon`, `Matrix`, `Amber CRT`, `Noir`, `Rose Glow`) or customize manually.
2. Choose a **Character Set** (e.g. `Detailed Portrait (70)`, `Unicode Blocks`, `Cyber / Code`, `Binary`, or `Custom Ramp`).
3. Tune **Detail (Columns)**, **Character Size**, **Letter/Line Gap**, **Contrast**, **Brightness**, **Colour Accuracy**, **Tone Gamma**, **Edge Detail Boost**, and **Backdrop Cutoff**.
4. Pick a **Background Colour** swatch or custom hex colour; toggle **Ordered Dither (4×4)** or **Invert Tone**.
5. Pick one of 6 animation presets on the left rail:
   - `Particle Assembly`, `Digital Rain`, `Scanning Reveal`, `Glitch Formation`, `Wave Formation`, `Random Scatter`.
6. Toggle **WebGL2 GPU** / **Canvas2D Fallback** in the header if needed.

---

## 4. Text Portrait Workflow

1. Switch to **Text Portrait** in the top bar.
2. Choose a **Portrait Priority**:
   - **Max Likeness:** Dense single-character & short-word micro-tokens preserving eyes, eyebrows, nose, lips, jawline, and hairline.
   - **Balanced:** Clear facial resemblance paired with readable words.
   - **Readable:** Full intact phrases with generous spacing.
3. Choose a **Phrase Collection** (`I LOVE YOU`, `I MISS YOU`, `SORRY`, `FOREVER`, `HAPPY BIRTHDAY`, or `Custom Phrases`).
4. Enter **Custom Phrases / Names** (one per line or comma-separated). Toggle **Mix custom phrases with collection** to weave them together.
5. Toggle any combination of the **12 supported languages** (`English`, `Hindi`, `Sanskrit`, `Spanish`, `French`, `German`, `Japanese`, `Korean`, `Arabic`, `Bengali`, `Tamil`, `Telugu`). Unsupported font glyphs are automatically detected and omitted with a warning so empty boxes never appear.
6. Fine-tune **Rows**, **Scale**, **Min/Max px**, **Weight**, **Letter**, **Line**, **Tilt°**, **Facial**, **Likeness**, **Edge Preservation**, **Text Orientation**, **Colour Mode** (`Sampled`, `Monochrome`, `Duotone`), **Mixed Lang**, and **2× Supersample** (applied automatically to full-res PNG/MP4 exports).
7. Pick one of 6 text animation presets:
   - `Love Letter Reveal`, `Floating Words`, `Color Reveal`, `Particle Text`, `Word Rain`, `Heartbeat Text`.

> **Tip for sharpest eyes & lips:** Use **Max Likeness**, keep **Edge Preservation** at `75–90%`, and use English/Latin (or increase **Rows** to `70–90`).

---

## 5. Creative Experiences

Switch to **Creative Experiences** and filter by category (`All (12)`, `Portraits`, `Trees`, `Cosmic`, `Flora`, `Audio`):

- **Portraits:** `Love Letter Portrait` & `Sorry Portrait` (use your uploaded photo via pure text typography; move your mouse over the live canvas to reveal sampled colour with the **Hover Brush**!)
- **Trees:** `Christmas Tree Sentences`, `Code Sakura`, `One Tree Four Seasons` (switch between **All 4 Seasons** cycle or lock a single season)
- **Cosmic:** `I Miss You Universe`, `Love Heart 3D`, `Sorry Teddy`
- **Flora:** `Love Words Flower`, `Particle Rose Bouquet`, `Her Garden`
- **Audio:** `Krishna Beats` (procedural sacred mandala, golden embers, peacock-feather crown, bansuri silhouette & Devanagari word particles synced to audio beats)

Customize **Custom Phrase(s)**, **Colour Palette** (`Signature`, `Rose Gold`, `Cyber Aurora`, `Warm Candle`, `Emerald Mist`), **Languages**, **Orbit** speed, **Particles**, **Footer Message**, **Beat Reactive**, and **Hover Brush**.

---

## 6. Animation & Timeline Controls

- **Duration (`2–30s`):** Controls the *actual visual progression* across the entire timeline (longer duration smoothly slows and extends every animation; nothing finishes early and sits static).
- **Reveal Direction:** `Center Out`, `Edges In`, `Top → Bottom`, `Bottom → Top`, `Left → Right`, `Right → Left`.
- **Glow Intensity & Glow Quality:** `Off`, `Fast` (recommended for live preview), or `High` (maximum bloom quality).
- **Seamless Exit Dissolve:** Fades smoothly out during the final 14% for seamless social-media loops.
- **Transport:** Play/Pause (`Space`), Restart (`R`), Loop toggle, timeline scrubber, and frame step (`←` / `→`).

---

## 7. Background Audio Controls

1. Click **+ Add Local Audio (MP3/WAV/M4A)** in Section 4 (`Video Export`).
2. Review the mini **waveform preview**.
3. Adjust **Volume**, **Trim Start**, **Fade In**, **Fade Out**, and **Mute** (preview only).
4. Enable **Beat-Reactive Glow Pulse** to drive deterministic glow pulses from a 30 Hz RMS energy envelope during both preview and MP4 export.
5. Click **Remove** to unload the track immediately.

---

## 8. Exports, Overlays & Recipes

- **Title / Handle Overlay:** Enable in Section 4 to composite a crisp monospace title & `@handle` identically onto live preview, PNG snapshots, and MP4 exports.
- **Export Target Presets:** One-click `Reels 9:16`, `YouTube 16:9`, `60fps Pro`, or `Compact`.
- **Export MP4 Video:** Deterministic frame-by-frame **H.264 + AAC** (`faststart`) via WebCodecs + `mp4-muxer`. Click **Cancel** anytime to abort cleanly.
- **Export Both (9:16 + 16:9):** Sequentially exports both `1080×1920` and `1920×1080` MP4s.
- **Save PNG:** Downloads a full-resolution (`1080×1920` or `1920×1080`) PNG of the current frame.
- **Save TXT / Copy ASCII:** Exports pure character art text (`ASCII` or `Text Portrait` modes).
- **Save / Load Recipe (`.json`):** Saves or restores all style, typography, animation, overlay, and experience settings as portable JSON — **zero uploaded photographs or audio are ever stored in recipes**.

---

## 9. Clear Session

Click **Clear Session** in the header anytime to immediately discard uploaded photographs, audio buffers, and generated character grids from memory and clear all active canvases.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / Pause preview |
| `R` | Restart animation |
| `←` / `→` | Step 1 frame backward / forward |
| `Ctrl + V` | Paste image from clipboard |
| `?` | Toggle shortcuts & privacy modal |
| `Esc` | Close modal |
