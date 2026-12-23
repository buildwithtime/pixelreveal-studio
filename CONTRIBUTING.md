# Contributing to PixelReveal Studio

Thank you for your interest in improving **PixelReveal Studio**! We welcome bug reports, performance improvements, documentation edits, and new Creative Experiences.

## Core Project Principles

Every contribution must preserve these invariants:

1. **ASCII & Typography Forever:** Never draw raw uploaded photographs into preview or export frames.
2. **100% Local-First Privacy:** Never add telemetry, analytics, cloud APIs, external CDNs, mandatory accounts, or persistent storage of user photographs/audio.
3. **Minimal Dependencies:** Avoid adding runtime npm packages unless strictly necessary and license-compatible with MIT.
4. **Deterministic Timing:** Animations must evaluate purely from normalized progress `t ∈ [0..1]`.
5. **Respect Licensing:** Only submit original code or properly attributed MIT/Apache-2.0/BSD-compatible code. Never copy unlicensed code from third-party repositories.

## Workflow

1. Fork the repository and create a branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies cleanly:
   ```bash
   npm ci
   ```
3. Make focused, minimal edits following existing TypeScript conventions (strict mode, explicit `.ts` extensions on relative imports used by Node tests).
4. Run all required checks before submitting:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```
5. Manually inspect visual output in Chrome or Edge for any rendering/animation changes (both `9:16` and `16:9` aspect ratios).
6. Open a pull request describing what changed, why, and any visual/export verification performed.

## Commit Style

Use concise, imperative, descriptive commits:
- `feat: add aurora ribbon creative experience`
- `perf: avoid per-glyph shadowBlur in text portrait loop`
- `fix: preserve EXIF orientation on landscape cover crops`
- `docs: clarify Linux Noto font setup`

## Reporting Bugs

Open a GitHub issue with:
- Browser name & version (e.g. Chrome 131 on Windows 11)
- Active mode (`ASCII Portrait` / `Text Portrait` / `Creative Experiences`)
- Steps to reproduce & expected vs. actual behavior
- Any console error messages (please **never** attach private photographs unless you wish to share them publicly).
