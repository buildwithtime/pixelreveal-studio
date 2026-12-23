# Installation Guide — PixelReveal Studio

PixelReveal Studio is a **100% local, zero-backend** web application. It requires **no database, no API keys, no `.env` file, and no cloud account**.

## System Requirements

- **Node.js:** `v20.x` or newer (tested on Node `v22.20.0`)
- **npm:** `v10.x` or newer (bundled with Node 20+)
- **Browser:** Modern desktop Chromium browser (**Chrome**, **Edge**, **Brave**, or **Arc**) recommended for hardware WebGL2 rendering and native **WebCodecs H.264 + AAC MP4** export.
- **Disk Space:** ~120 MB (including `node_modules` and production `dist/` bundle).
- **Optional CLI:** `ffmpeg` is **not required** for Chromium MP4 export. Only needed if you export `.webm` from a fallback browser and want to transcode locally.

---

## Windows (PowerShell / Windows Terminal)

```powershell
# 1. Verify Node.js & npm versions
node -v
npm -v

# 2. Clone the repository
git clone https://github.com/buildwithtime/pixelreveal-studio.git
cd pixelreveal-studio

# 3. Clean install locked dependencies
npm ci

# 4. Run development server (hot reload)
npm run dev
```

Open **`http://127.0.0.1:5173`** in Chrome or Edge.

---

## macOS (Terminal)

```bash
# 1. Verify Node.js & npm (install via Homebrew if needed: brew install node@22)
node -v
npm -v

# 2. Clone & install
git clone https://github.com/buildwithtime/pixelreveal-studio.git
cd pixelreveal-studio
npm ci

# 3. Start dev server
npm run dev
```

Open **`http://127.0.0.1:5173`** in Chrome, Edge, or Brave.

> **Note:** On macOS, complex Unicode scripts (Devanagari, Arabic, Japanese, Korean, Tamil, Telugu, Bengali) use built-in system fonts (`Kohinoor Devanagari`, `Hiragino Sans`, `Apple SD Gothic Neo`, `Geeza Pro`, etc.) automatically.

---

## Linux (Ubuntu / Debian / Fedora / Arch)

```bash
# 1. Verify Node.js >= 20
node -v
npm -v

# 2. Clone & install
git clone https://github.com/buildwithtime/pixelreveal-studio.git
cd pixelreveal-studio
npm ci

# 3. Start dev server
npm run dev
```

> **Optional Linux fonts for all 12 Text Portrait languages:**
> ```bash
> sudo apt install fonts-noto-core fonts-noto-cjk
> ```

---

## Verification, Production Build & Local Preview

```bash
npm run typecheck   # Strict TypeScript validation (tsc --noEmit)
npm test            # Run automated unit tests
npm run build       # Build static production bundle into dist/
npm run preview     # Serve dist/ locally at http://127.0.0.1:4173
```

---

## Portable Static Hosting (Copy `dist/` Anywhere)

After `npm run build`, the `dist/` directory is completely self-contained. Copy `dist/` to another machine and serve it over loopback (`127.0.0.1`) with any static HTTP server:

```bash
# Python 3 (built into macOS/Linux & many Windows setups)
python -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Then open **`http://127.0.0.1:4173`**. Do **not** open `dist/index.html` directly via `file://` because ES modules, Web Workers, clipboard access, and WebCodecs require an HTTP origin (`http://127.0.0.1` or `http://localhost`).

---

## Common Installation Errors

| Symptom | Cause | Fix |
| --- | --- | --- |
| `npm ci` fails with `EPERM` on `esbuild.exe` (Windows) | An earlier `vite` / `vite preview` server is still locking the binary | Stop the running dev/preview server (`Ctrl+C`) and re-run `npm ci` |
| `npm test` fails with unknown flag `--experimental-strip-types` | Node.js version older than `v22.6` | Upgrade to Node.js `v22+` (LTS) to run `tests/*.test.ts` directly |
| Port `5173` or `4173` already in use | Another process is bound to the port | Run `npx vite --port 5180` or stop the other server |
| `npm ci` complains about lockfile mismatch | Using an incompatible npm version or edited `package.json` | Run `npm install` or upgrade npm (`npm install -g npm@latest`) |
| Warning: `mp4-muxer@5.2.2 deprecated` | Upstream notice pointing to successor package | Expected and harmless; `mp4-muxer@5.2.2` works reliably with 0 vulnerabilities |
