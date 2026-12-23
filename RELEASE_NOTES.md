# Release Notes — PixelReveal Studio v1.1.0

**Version:** `v1.1.0`  
**Release Date:** 2026-12-23  
**License:** MIT (original source; third-party notices in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md))  
**Repository:** https://github.com/buildwithtime/pixelreveal-studio

## What's New in `v1.1.0`

- **Krishna Divine Motion (`krishna-divine-motion`):** Pure ASCII-forever recreation preserving the character composition completely still (`0.00%` drift on face, crown, jewellery, clothing, hand, ring, and background) while animating the **Mor Pankh** (gentle sway, tip flutter, iridescent shimmer) and **Sudarshan Chakra** (continuous spinning ASCII spokes/blades, golden illumination, controlled light trails) independently with exact seamless looping (`t=0 === t=1`).
- **Krishna: The Divine Journey (`krishna-divine-journey`):** Complete 9-scene continuous ASCII story (*The Universe → Earth Formation → Zoom into India → Journey to Vrindavan → Krishna's Childhood → The Demon Encounter → Divine Transformation → Krishna Revelation → Divine Finale*) with normalized camera/transition timeline and recognizable tricolor India ASCII map + Vrindavan beacon.
- **Pixel-Space Aspect Preservation:** Optional `customOutputDims` crop mapping in `ImageProcessingEngine` preserves original image aspect ratios (`1280×1024`, `1280×960`, `9:16`, `16:9`) without vertical cropping.
- **Automated Verification:** `12 / 12` unit tests passing, strict `tsc --noEmit` (`0 errors`), clean Vite production build, and verified H.264 MP4 exports.

## Reinstall Anytime

```bash
git clone https://github.com/buildwithtime/pixelreveal-studio.git
cd pixelreveal-studio
npm ci
npm run dev
# Open http://127.0.0.1:5173 in Chrome, Edge, or Brave
```
