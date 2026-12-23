import assert from 'node:assert/strict';
import test from 'node:test';
import { AnimationEngine } from '../src/engines/AnimationEngine.ts';
import { computeAspectCrop, computeGridLayout, exportGridAsText } from '../src/engines/ImageProcessingEngine.ts';
import { parseAnyRecipe, parseRecipe, serializeExperienceRecipe, serializeRecipe, serializeTextRecipe } from '../src/utils/recipe.ts';
import { buildPhraseList, COLLECTION_PHRASES, SUPPORTED_LANGUAGES } from '../src/data/textPhrases.ts';
import { computeSobelEdgeMap } from '../src/engines/TextPortraitEngine.ts';
import { TextPortraitAnimationEngine } from '../src/engines/TextPortraitAnimationEngine.ts';
import { renderCreativeExperience } from '../src/experiences/registry.ts';
import {
  computeChakraRotation,
  computeFeatherOffset,
  DEFAULT_KRISHNA_REGIONS,
  getFeatherMaskWeight,
  isInChakraMask,
} from '../src/experiences/krishnaDivineMotion.ts';
import {
  classifyWorldLand,
  evaluateJourneyTimeline,
  getPrimaryScene,
  INDIA_POLYGON,
  JOURNEY_SCENES,
  pointInPolygon,
  VRINDAVAN_IN_INDIA,
} from '../src/experiences/krishnaJourneyData.ts';
import {
  CREATIVE_EXPERIENCES,
  DEFAULT_KRISHNA_MOTION,
  TEXT_ANIMATION_PRESETS,
  type TextPortraitGrid,
  type TextWordCell,
} from '../src/types.ts';
import {
  ANIMATION_PRESETS,
  buildAtlasChars,
  CHARACTER_SETS,
  COLOR_MODES,
  EFFECT_CHARSET,
  getActiveCharset,
  hexToRgb,
  LOOK_PRESETS,
  type AnimationSettings,
  type AsciiCellGrid,
  type RevealDirection,
} from '../src/types.ts';

function makeSyntheticGrid(
  cols: number,
  rows: number,
  outputWidth: number,
  outputHeight: number,
): AsciiCellGrid {
  const charset = CHARACTER_SETS[1].chars; // ' .:-=+*#%@'
  const atlasChars = buildAtlasChars(charset);
  const total = cols * rows;
  const charIndices = new Uint16Array(total);
  const colors = new Uint8Array(total * 3);
  const luminance = new Float32Array(total);
  const visible = new Uint8Array(total);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      const dx = (x / (cols - 1)) - 0.5;
      const dy = (y / (rows - 1)) - 0.5;
      const dist = Math.hypot(dx, dy);
      const lum = Math.max(0, Math.min(1, 1 - dist * 1.4));
      luminance[i] = lum;
      const ci = Math.round(lum * (charset.length - 1));
      const ch = charset[ci];
      charIndices[i] = Math.max(0, atlasChars.indexOf(ch));
      colors[i * 3] = Math.round((x / cols) * 255);
      colors[i * 3 + 1] = Math.round(lum * 255);
      colors[i * 3 + 2] = Math.round((y / rows) * 255);
      visible[i] = ch !== ' ' && lum >= 0.08 ? 1 : 0;
    }
  }

  const cellNormW = 1 / cols;
  const cellNormH = 1 / rows;

  return {
    cols,
    rows,
    charset,
    effectCharset: EFFECT_CHARSET,
    atlasChars,
    charIndices,
    colors,
    luminance,
    visible,
    bgColor: [5, 7, 13],
    bgHex: '#05070d',
    outputWidth,
    outputHeight,
    cellNormW,
    cellNormH,
    originX: 0,
    originY: 0,
    glyphScale: 1,
    fontFamily: 'monospace',
    glyphAspect: 1.65,
    version: Math.floor(Math.random() * 1_000_000),
  };
}

test('aspect-ratio crop never stretches portraits or landscapes', () => {
  const cases = [
    { srcW: 1080, srcH: 1920, dstW: 100, dstH: 178 }, // 9:16 -> 9:16
    { srcW: 4000, srcH: 3000, dstW: 108, dstH: 192 }, // 4:3 -> 9:16
    { srcW: 3000, srcH: 4000, dstW: 192, dstH: 108 }, // 3:4 -> 16:9
    { srcW: 1920, srcH: 1080, dstW: 192, dstH: 108 }, // 16:9 -> 16:9
    { srcW: 2048, srcH: 2048, dstW: 108, dstH: 192 }, // 1:1 -> 9:16
  ];

  for (const c of cases) {
    const cover = computeAspectCrop(c.srcW, c.srcH, c.dstW, c.dstH, {
      fitMode: 'cover',
      focalX: 0.5,
      focalY: 0.4,
      zoom: 1.2,
    });
    const srcCropRatio = cover.sw / cover.sh;
    const dstRatio = cover.dw / cover.dh;
    assert.ok(
      Math.abs(srcCropRatio - dstRatio) < 0.001,
      `Cover crop stretched aspect: ${srcCropRatio} vs ${dstRatio}`,
    );
    assert.ok(cover.sx >= 0 && cover.sy >= 0);
    assert.ok(cover.sx + cover.sw <= c.srcW + 0.01);
    assert.ok(cover.sy + cover.sh <= c.srcH + 0.01);

    const contain = computeAspectCrop(c.srcW, c.srcH, c.dstW, c.dstH, {
      fitMode: 'contain',
      focalX: 0.5,
      focalY: 0.5,
      zoom: 1,
    });
    const containRatio = contain.dw / contain.dh;
    const origRatio = c.srcW / c.srcH;
    assert.ok(
      Math.abs(containRatio - origRatio) < 0.001,
      `Contain fit stretched aspect: ${containRatio} vs ${origRatio}`,
    );
  }
});

test('character sets, atlas builder, and hex color parser work accurately', () => {
  assert.deepEqual(hexToRgb('#05070d'), [5, 7, 13]);
  assert.deepEqual(hexToRgb('#fff'), [255, 255, 255]);
  assert.equal(getActiveCharset({ characterSetId: 'binary', customCharacters: '' }), ' .01');
  assert.equal(getActiveCharset({ characterSetId: 'custom', customCharacters: ' .#X' }), ' .#X');
  assert.equal(getActiveCharset({ characterSetId: 'custom', customCharacters: 'a' }), ' .:-=+*#%@');

  const atlas = buildAtlasChars(' .:-=+*#%@');
  assert.ok(atlas.includes('@'));
  assert.equal(new Set(atlas).size, atlas.length, 'Atlas should deduplicate characters');
});

test('grid layout fills 9:16 and 16:9 frames without shrinking or stretching', () => {
  const glyphAspect = 1.65;
  const cases = [
    { outW: 1080, outH: 1920, cols: 108 },
    { outW: 1920, outH: 1080, cols: 108 },
    { outW: 1080, outH: 1920, cols: 64 },
    { outW: 1920, outH: 1080, cols: 160 },
  ];

  for (const c of cases) {
    const targetAspect = c.outW / c.outH;
    const rows = Math.max(16, Math.round((c.cols / targetAspect) / glyphAspect));
    const layout = computeGridLayout(c.cols, rows, glyphAspect, c.outW, c.outH);

    // At least one axis must fill nearly 100% of the canvas; the other must be >= 95% and <= 100%.
    assert.ok(layout.totalNormW <= 1.0001 && layout.totalNormH <= 1.0001, 'Grid must not overflow canvas');
    assert.ok(
      Math.max(layout.totalNormW, layout.totalNormH) > 0.995,
      `Grid did not fill canvas: ${layout.totalNormW} x ${layout.totalNormH}`,
    );
    assert.ok(
      Math.min(layout.totalNormW, layout.totalNormH) > 0.94,
      `Grid left excessive empty margin: ${layout.totalNormW} x ${layout.totalNormH}`,
    );

    // Verify true pixel cell aspect ratio equals glyphAspect exactly.
    const cellPxW = layout.cellNormW * c.outW;
    const cellPxH = layout.cellNormH * c.outH;
    assert.ok(
      Math.abs((cellPxH / cellPxW) - glyphAspect) < 0.001,
      `Cell aspect distorted: ${cellPxH / cellPxW} vs ${glyphAspect}`,
    );
  }
});

test('all 6 animation presets are deterministic, finite, and converge accurately', () => {
  const grid = makeSyntheticGrid(36, 48, 1080, 1920);
  const engine = new AnimationEngine();
  const directions: RevealDirection[] = [
    'bottom-top',
    'top-bottom',
    'left-right',
    'right-left',
    'center-out',
    'edges-in',
  ];

  // Confirm pure ASCII grid holds no photographic image reference.
  assert.equal('image' in grid, false);
  assert.equal('bitmap' in grid, false);
  assert.equal('src' in grid, false);

  for (const presetDef of ANIMATION_PRESETS) {
    for (const dir of directions) {
      const settings: AnimationSettings = {
        preset: presetDef.id,
        direction: dir,
        duration: 6,
        revealFraction: 0.78,
        exitDissolve: false,
        particleDensity: 0.5,
        glowIntensity: 0.75,
        subtleMotion: 0,
        scrambleIntensity: 0.7,
      };

      const frameMidA = engine.evaluate(0.32, grid, settings);
      const snapshotPosA = Float32Array.from(frameMidA.positions.subarray(0, frameMidA.count * 2));
      const frameMidB = engine.evaluate(0.32, grid, settings);
      const snapshotPosB = frameMidB.positions.subarray(0, frameMidB.count * 2);

      assert.deepEqual(snapshotPosA, snapshotPosB, `Preset ${presetDef.id} (${dir}) must be deterministic`);

      // Check all outputs are finite numbers.
      for (const t of [0, 0.25, 0.6, 1.0]) {
        const frame = engine.evaluate(t, grid, settings);
        assert.ok(frame.count >= 0);
        for (let i = 0; i < frame.count; i++) {
          assert.ok(Number.isFinite(frame.positions[i * 2]));
          assert.ok(Number.isFinite(frame.positions[i * 2 + 1]));
          assert.ok(Number.isFinite(frame.scales[i * 2]));
          assert.ok(Number.isFinite(frame.scales[i * 2 + 1]));
          assert.ok(Number.isFinite(frame.rotations[i]));
          assert.ok(Number.isFinite(frame.colors[i * 4]));
          assert.ok(Number.isFinite(frame.colors[i * 4 + 3]));
          assert.ok(Number.isFinite(frame.glyphs[i]));
          assert.ok(Number.isFinite(frame.glows[i]));
        }
      }

      // At t=1.0 with subtleMotion=0, every visible portrait character must settle at its exact cell.
      const finalFrame = engine.evaluate(1.0, grid, settings);
      let visibleCount = 0;
      for (let i = 0; i < grid.visible.length; i++) if (grid.visible[i]) visibleCount++;
      assert.ok(
        finalFrame.count >= visibleCount,
        `Preset ${presetDef.id} (${dir}) dropped characters at t=1.0 (${finalFrame.count} < ${visibleCount})`,
      );
      let settled = 0;
      for (let i = 0; i < visibleCount; i++) {
        if (finalFrame.colors[i * 4 + 3] > 0.99) settled++;
      }
      assert.equal(
        settled,
        visibleCount,
        `Preset ${presetDef.id} (${dir}) had unsettled characters at t=1.0`,
      );
    }
  }
});

test('Phase 2 ASCII text export and studio looks are valid', () => {
  const grid = makeSyntheticGrid(24, 12, 1920, 1080);
  const txt = exportGridAsText(grid);
  const lines = txt.split('\n');
  assert.equal(lines.length, 12);
  for (const line of lines) {
    assert.equal(line.length, 24);
  }
  assert.ok(LOOK_PRESETS.length >= 6);
  assert.ok(COLOR_MODES.length >= 6);
  for (const look of LOOK_PRESETS) {
    assert.ok(look.patch.colorMode);
    assert.ok(look.patch.characterSetId);
  }
});

test('Phase 3 exit dissolve and recipe round-trip contain zero media bytes', () => {
  const grid = makeSyntheticGrid(28, 36, 1080, 1920);
  const engine = new AnimationEngine();
  const frame = engine.evaluate(1.0, grid, {
    preset: 'particle-assembly',
    direction: 'center-out',
    duration: 5,
    revealFraction: 0.75,
    exitDissolve: true,
    particleDensity: 0,
    glowIntensity: 0.75,
    subtleMotion: 0,
    scrambleIntensity: 0.5,
  });
  assert.equal(frame.count, 0, 'Exit dissolve at t=1.0 should smoothly fade all glyphs out');

  const json = serializeRecipe(
    { aspectRatio: '9:16', fitMode: 'cover', focalX: 0.5, focalY: 0.4, zoom: 1.1 },
    {
      characterSetId: 'detailed',
      customCharacters: ' .@#',
      columns: 108,
      characterSize: 1.08,
      letterSpacing: 1,
      lineSpacing: 0.98,
      contrast: 18,
      brightness: 4,
      colorAccuracy: 1.15,
      gamma: 1.08,
      edgeBoost: 0.25,
      colorMode: 'rgb',
      customTintColor: '#22d3ee',
      glowQuality: 'fast',
      backgroundColor: '#05070d',
      dithering: true,
      invertLuminance: false,
      fontFamily: 'monospace',
      backgroundThreshold: 0.05,
    },
    {
      preset: 'digital-rain',
      direction: 'top-bottom',
      duration: 6,
      revealFraction: 0.75,
      exitDissolve: true,
      particleDensity: 0.6,
      glowIntensity: 0.8,
      subtleMotion: 0.4,
      scrambleIntensity: 0.7,
    },
    {
      enabled: true,
      title: 'PIXELREVEAL',
      subtitle: '@creator',
      position: 'bottom',
      color: '#eef2ff',
      size: 1.1,
      fadeInAt: 0.65,
      backdrop: true,
    },
  );
  assert.equal(json.includes('data:image'), false);
  assert.equal(json.includes('audioBuffer'), false);
  const parsed = parseRecipe(json);
  assert.equal(parsed.schema, 'pixelreveal-recipe/v1');
  assert.equal(parsed.animSettings.exitDissolve, true);
  assert.equal(parsed.overlaySettings.title, 'PIXELREVEAL');
  assert.throws(() => parseRecipe('{"schema":"wrong"}'));
});

test('duration slider scales all 6 presets proportionally across 5s, 10s, 15s, and 30s without early static hold', () => {
  const grid = makeSyntheticGrid(32, 40, 1080, 1920);
  const engine = new AnimationEngine();
  const durations = [5, 10, 15, 30];
  const sampleFracs = [0.25, 0.5, 0.75, 0.85, 1.0];

  for (const presetDef of ANIMATION_PRESETS) {
    // 1. Capture baseline at duration = 5s for every sample fraction.
    const baseline = new Map<number, { pos: Float32Array; glyphs: Float32Array; colors: Float32Array; count: number }>();
    for (const frac of sampleFracs) {
      const f = engine.evaluate(frac, grid, {
        preset: presetDef.id,
        direction: presetDef.defaultDirection,
        duration: 5,
        revealFraction: 1.0,
        exitDissolve: false,
        particleDensity: 0.6,
        glowIntensity: 0.75,
        subtleMotion: 0.4,
        scrambleIntensity: 0.7,
      });
      baseline.set(frac, {
        pos: Float32Array.from(f.positions.subarray(0, f.count * 2)),
        glyphs: Float32Array.from(f.glyphs.subarray(0, f.count)),
        colors: Float32Array.from(f.colors.subarray(0, f.count * 4)),
        count: f.count,
      });
    }

    // 2. Assert exact proportional equivalence at 10s, 15s, and 30s for identical normalized progress (time / duration).
    for (const dur of durations.slice(1)) {
      for (const frac of sampleFracs) {
        const realTimeSec = frac * dur;
        const normalizedT = realTimeSec / dur;
        const f = engine.evaluate(normalizedT, grid, {
          preset: presetDef.id,
          direction: presetDef.defaultDirection,
          duration: dur,
          revealFraction: 1.0,
          exitDissolve: false,
          particleDensity: 0.6,
          glowIntensity: 0.75,
          subtleMotion: 0.4,
          scrambleIntensity: 0.7,
        });
        const ref = baseline.get(frac)!;
        assert.equal(f.count, ref.count, `${presetDef.id} count mismatch at ${dur}s (frac=${frac})`);
        assert.deepEqual(
          f.positions.subarray(0, f.count * 2),
          ref.pos,
          `${presetDef.id} positions did not scale proportionally at ${dur}s (frac=${frac})`,
        );
        assert.deepEqual(
          f.glyphs.subarray(0, f.count),
          ref.glyphs,
          `${presetDef.id} glyph scramble did not scale proportionally at ${dur}s (frac=${frac})`,
        );
        assert.deepEqual(
          f.colors.subarray(0, f.count * 4),
          ref.colors,
          `${presetDef.id} colors did not scale proportionally at ${dur}s (frac=${frac})`,
        );
      }
    }

    // 3. Verify continuous animation progress into the final 15% (no premature static hold at t=0.85).
    const f85 = baseline.get(0.85)!;
    const f100 = baseline.get(1.0)!;
    let deltaSum = 0;
    const checkCount = Math.min(f85.count, f100.count);
    for (let i = 0; i < checkCount; i++) {
      deltaSum += Math.abs(f85.pos[i * 2] - f100.pos[i * 2]);
      deltaSum += Math.abs(f85.pos[i * 2 + 1] - f100.pos[i * 2 + 1]);
      deltaSum += Math.abs(f85.colors[i * 4 + 3] - f100.colors[i * 4 + 3]);
    }
    assert.ok(
      deltaSum > 0.5 || f85.count !== f100.count,
      `${presetDef.id} appeared prematurely static between t=0.85 and t=1.00`,
    );
  }
});

test('Text Portrait Studio supports 12 languages, 5 collections, 6 proportional animations, and backward-compatible recipes', () => {
  // 1. All 12 languages across all 5 built-in collections
  assert.equal(SUPPORTED_LANGUAGES.length, 12);
  const collectionIds = ['i-love-you', 'i-miss-you', 'sorry', 'forever', 'happy-birthday'] as const;
  for (const cid of collectionIds) {
    for (const lang of SUPPORTED_LANGUAGES) {
      const phrase = COLLECTION_PHRASES[cid][lang.id];
      assert.ok(phrase && phrase.trim().length > 0, `Missing phrase for ${cid} / ${lang.id}`);
    }
  }
  const mixed = buildPhraseList('i-love-you', ['en', 'hi', 'ar', 'ja'], 'FOREVER MAYA, ALWAYS', true);
  assert.equal(mixed.length, 6);
  assert.equal(mixed.find((p) => p.lang === 'ar')?.rtl, true);
  assert.equal(mixed.some((p) => p.text === 'FOREVER MAYA'), true);

  // 2. Build pure text-only grid (zero image reference)
  const words: TextWordCell[] = [];
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 5; col++) {
      const nx = (col + 0.5) / 5;
      const ny = (row + 0.5) / 12;
      words.push({
        text: mixed[(row + col) % mixed.length].text,
        x: nx,
        y: ny,
        nx,
        ny,
        row,
        col,
        sizeScale: 1,
        baseRot: 0,
        r: nx,
        g: 0.6,
        b: ny,
        lum: 0.5 + 0.4 * Math.sin(nx * 3),
        rtl: mixed[(row + col) % mixed.length].rtl,
        lang: mixed[(row + col) % mixed.length].lang,
      });
    }
  }
  const textGrid: TextPortraitGrid = {
    words,
    rows: 12,
    outputWidth: 1080,
    outputHeight: 1920,
    baseFontPx: 28,
    fontFamily: 'sans-serif',
    bgColor: [5, 7, 13],
    bgHex: '#05070d',
    unsupportedChars: [],
    unsupportedLangs: [],
    version: 1,
  };
  assert.equal('bitmap' in textGrid, false);
  assert.equal('image' in textGrid, false);

  // 3. All 6 text animations: deterministic, finite, proportional across 5s/10s/15s/30s
  const anim = new TextPortraitAnimationEngine();
  for (const preset of TEXT_ANIMATION_PRESETS) {
    const s5 = anim.evaluate(0.4, textGrid, preset.id, preset.defaultDirection, {
      duration: 5,
      revealFraction: 1,
      exitDissolve: false,
      subtleMotion: 0.4,
    });
    const refX = Float32Array.from(s5.x.subarray(0, s5.count));
    const refY = Float32Array.from(s5.y.subarray(0, s5.count));

    for (const dur of [10, 15, 30]) {
      const sD = anim.evaluate(0.4, textGrid, preset.id, preset.defaultDirection, {
        duration: dur,
        revealFraction: 1,
        exitDissolve: false,
        subtleMotion: 0.4,
      });
      assert.deepEqual(sD.x.subarray(0, sD.count), refX, `${preset.id} x must scale proportionally at ${dur}s`);
      assert.deepEqual(sD.y.subarray(0, sD.count), refY, `${preset.id} y must scale proportionally at ${dur}s`);
    }

    const sEnd = anim.evaluate(1.0, textGrid, preset.id, preset.defaultDirection, {
      duration: 10,
      revealFraction: 1,
      exitDissolve: false,
      subtleMotion: 0,
    });
    for (let i = 0; i < sEnd.count; i++) {
      assert.ok(Number.isFinite(sEnd.x[i]) && Number.isFinite(sEnd.y[i]) && Number.isFinite(sEnd.alpha[i]));
    }
  }

  // 4. Separate text recipe schema & zero media bytes
  const txtJson = serializeTextRecipe(
    { aspectRatio: '9:16', fitMode: 'cover', focalX: 0.5, focalY: 0.4, zoom: 1 },
    {
      collection: 'i-love-you',
      customText: 'MAYA',
      languages: ['en', 'hi', 'ja'],
      mixCustomWithCollection: true,
      repetitions: 1,
      wordSpacing: 0.65,
      fontSizeScale: 1,
      fontFamily: 'sans-serif',
      density: 46,
      priorityMode: 'likeness',
      minFontSize: 9,
      maxFontSize: 28,
      fontWeight: 700,
      letterSpacing: 0,
      lineSpacing: 0.94,
      textRotation: 0,
      facialDetail: 0.82,
      portraitLikeness: 0.85,
      edgePreservation: 0.8,
      mixedLanguageMode: true,
      supersampling: true,
      orientation: 'wave',
      variableSizing: true,
      colorMode: 'duotone',
      colorAccuracy: 1.2,
      monoColor: '#ffffff',
      duoDark: '#312e81',
      duoLight: '#f472b6',
      contrast: 22,
      brightness: 6,
      gamma: 1.08,
      edgeBoost: 0.3,
      backgroundThreshold: 0.06,
      invertLuminance: false,
      backgroundColor: '#05070d',
      animPreset: 'heartbeat-text',
      direction: 'center-out',
    },
    {
      preset: 'particle-assembly',
      direction: 'center-out',
      duration: 10,
      revealFraction: 1,
      exitDissolve: false,
      particleDensity: 0.7,
      glowIntensity: 0.75,
      subtleMotion: 0.45,
      scrambleIntensity: 0.7,
    },
    'fast',
    {
      enabled: true,
      title: 'FOREVER',
      subtitle: '@studio',
      position: 'bottom',
      color: '#fff',
      size: 1,
      fadeInAt: 0.68,
      backdrop: true,
    },
  );
  assert.equal(txtJson.includes('data:image'), false);
  assert.equal(txtJson.includes('audioBuffer'), false);
  const parsedTxt = parseAnyRecipe(txtJson);
  assert.equal(parsedTxt.schema, 'pixelreveal-text-recipe/v1');
});

test('high-fidelity Sobel edge map highlights facial feature borders over flat areas', () => {
  const w = 32;
  const h = 32;
  const lum = new Float32Array(w * h);
  // Flat background (0.2) with crisp dark eye disc & bright lip bar
  lum.fill(0.2);
  for (let y = 10; y <= 14; y++) {
    for (let x = 8; x <= 12; x++) lum[y * w + x] = 0.92;
  }
  const edges = computeSobelEdgeMap(lum, w, h);
  // Border pixel around the bright square must have strong edge magnitude; interior/bg near 0
  assert.ok(edges[10 * w + 8] > 0.5, `Expected strong edge at feature corner, got ${edges[10 * w + 8]}`);
  assert.ok(edges[12 * w + 10] < 0.05, `Expected flat interior edge ~0, got ${edges[12 * w + 10]}`);
  assert.ok(edges[2 * w + 2] < 0.05, `Expected flat background edge ~0, got ${edges[2 * w + 2]}`);
});

function createMockCanvasContext(): CanvasRenderingContext2D {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const fakeCanvas = { width: 1080, height: 1920 };
  const ctx: Record<string, unknown> = {
    canvas: fakeCanvas,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'round',
    globalAlpha: 1,
    shadowBlur: 0,
    shadowColor: '',
    font: '16px sans-serif',
    textAlign: 'center',
    textBaseline: 'middle',
    direction: 'ltr',
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    clearRect: noop,
    fillText: noop,
    drawImage: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    measureText: (t: string) => ({ width: t.length * 10 }),
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

test('all 14 Creative Experiences render cleanly in 9:16 and 16:9 and round-trip experience recipes', () => {
  assert.equal(CREATIVE_EXPERIENCES.length, 14);
  const ctx = createMockCanvasContext();
  const dims = [
    { width: 1080, height: 1920 },
    { width: 1920, height: 1080 },
  ];

  for (const meta of CREATIVE_EXPERIENCES) {
    for (const d of dims) {
      for (const t of [0, 0.35, 0.72, 1.0]) {
        assert.doesNotThrow(() => {
          renderCreativeExperience({
            ctx,
            width: d.width,
            height: d.height,
            t,
            settings: {
              experienceId: meta.id,
              customPhrase: '',
              languages: ['en', 'hi', 'ja'],
              palette: 'signature',
              seasonMode: 'cycle',
              cameraOrbitSpeed: 1,
              particleScale: 1,
              beatReactive: true,
              showFooterMessage: true,
              footerMessage: meta.defaultFooter,
              interactiveBrush: false,
              backgroundColor: '#05070d',
            },
            beatEnergy: 0.4,
            glowIntensity: 0.8,
            quality: 'high',
            exitDissolve: false,
            textPortraitGrid: null,
          });
        }, `Experience ${meta.id} threw at ${d.width}x${d.height} t=${t}`);
      }
    }
  }

  // Experience recipe round-trip with zero media bytes
  const json = serializeExperienceRecipe(
    '9:16',
    {
      experienceId: 'one-tree-four-seasons',
      customPhrase: 'ALWAYS',
      languages: ['en', 'hi', 'sa'],
      palette: 'cyber-aurora',
      seasonMode: 'autumn',
      cameraOrbitSpeed: 1.2,
      particleScale: 1.0,
      beatReactive: true,
      showFooterMessage: true,
      footerMessage: 'through every season',
      interactiveBrush: false,
      backgroundColor: '#05070d',
    },
    {
      preset: 'particle-assembly',
      direction: 'center-out',
      duration: 12,
      revealFraction: 1,
      exitDissolve: false,
      particleDensity: 0.7,
      glowIntensity: 0.75,
      subtleMotion: 0.45,
      scrambleIntensity: 0.7,
    },
    'high',
    {
      enabled: false,
      title: 'STUDIO',
      subtitle: '@studio',
      position: 'bottom',
      color: '#fff',
      size: 1,
      fadeInAt: 0.68,
      backdrop: true,
    },
  );
  assert.equal(json.includes('data:image'), false);
  assert.equal(json.includes('audioBuffer'), false);
  const parsed = parseAnyRecipe(json);
  assert.equal(parsed.schema, 'pixelreveal-experience-recipe/v1');
  if (parsed.schema === 'pixelreveal-experience-recipe/v1') {
    assert.equal(parsed.experienceSettings.experienceId, 'one-tree-four-seasons');
    assert.equal(parsed.experienceSettings.seasonMode, 'autumn');
  }
});

test('Krishna Divine Motion isolates Mor Pankh and Sudarshan Chakra with seamless loops and zero body movement', () => {
  const cfg = { ...DEFAULT_KRISHNA_MOTION };

  // 1. Unrelated Krishna anatomy MUST stay strictly frozen outside both masks.
  const frozenPoints = [
    { name: 'face', x: 0.52, y: 0.44 },
    { name: 'eyes', x: 0.49, y: 0.42 },
    { name: 'smile', x: 0.51, y: 0.50 },
    { name: 'tilak', x: 0.515, y: 0.375 },
    { name: 'crown jewel', x: 0.52, y: 0.315 },
    { name: 'crown center', x: 0.535, y: 0.215 },
    { name: 'finger tip below chakra', x: 0.233, y: 0.392 },
    { name: 'raised hand ring', x: 0.22, y: 0.44 },
    { name: 'bracelet / arm', x: 0.21, y: 0.62 },
    { name: 'pearl necklaces', x: 0.54, y: 0.71 },
    { name: 'pitambara garment', x: 0.44, y: 0.84 },
    { name: 'background nebula', x: 0.82, y: 0.45 },
  ];
  for (const pt of frozenPoints) {
    assert.equal(getFeatherMaskWeight(pt.x, pt.y), 0, `${pt.name} must NOT be inside Mor Pankh mask`);
    assert.equal(isInChakraMask(pt.x, pt.y), false, `${pt.name} must NOT be inside Sudarshan Chakra mask`);
    const off = computeFeatherOffset(pt.x, pt.y, 0.25, cfg);
    assert.equal(off.dx, 0, `${pt.name} must have zero feather dx`);
    assert.equal(off.dy, 0, `${pt.name} must have zero feather dy`);
  }

  // 2. Active centers & feather stem anchor stability.
  assert.ok(isInChakraMask(DEFAULT_KRISHNA_REGIONS.chakra.cx, DEFAULT_KRISHNA_REGIONS.chakra.cy));
  assert.ok(getFeatherMaskWeight(0.42, 0.14) > 0.5, 'Feather tip must have strong mask weight');
  const stemOff = computeFeatherOffset(
    DEFAULT_KRISHNA_REGIONS.feather.anchorX,
    DEFAULT_KRISHNA_REGIONS.feather.anchorY,
    0.25,
    cfg,
  );
  assert.equal(stemOff.dx, 0, 'Feather stem tucked into crown must remain anchored (dx=0)');
  assert.equal(stemOff.dy, 0, 'Feather stem tucked into crown must remain anchored (dy=0)');

  // 3. Feather tip visibly moves during mid-cycle.
  const tipMid = computeFeatherOffset(0.42, 0.14, 0.125, cfg);
  assert.ok(Math.abs(tipMid.dx) > 0.001, 'Feather tip must sway during cycle');

  // 4. Seamless looping: t=0 and t=1 match identically for both elements.
  const tip0 = computeFeatherOffset(0.42, 0.14, 0, cfg);
  const tip1 = computeFeatherOffset(0.42, 0.14, 1, cfg);
  assert.ok(Math.abs(tip0.dx - tip1.dx) < 1e-9, 'Feather dx must loop seamlessly');
  assert.ok(Math.abs(tip0.dy - tip1.dy) < 1e-9, 'Feather dy must loop seamlessly');
  assert.ok(Math.abs(tip0.shimmer - tip1.shimmer) < 1e-9, 'Feather shimmer must loop seamlessly');

  const c0 = computeChakraRotation(0, cfg);
  const c1 = computeChakraRotation(1, cfg);
  assert.ok(Math.abs(Math.sin(c0) - Math.sin(c1)) < 1e-9, 'Chakra sin(angle) must loop seamlessly');
  assert.ok(Math.abs(Math.cos(c0) - Math.cos(c1)) < 1e-9, 'Chakra cos(angle) must loop seamlessly');

  // 5. True independence: disabling one never affects the other.
  const featherOff = { ...cfg, featherEnabled: false, chakraEnabled: true };
  assert.equal(computeFeatherOffset(0.42, 0.14, 0.25, featherOff).dx, 0);
  assert.ok(computeChakraRotation(0.25, featherOff) > 0);

  const chakraOff = { ...cfg, featherEnabled: true, chakraEnabled: false };
  assert.equal(computeChakraRotation(0.25, chakraOff), 0);
  assert.ok(Math.abs(computeFeatherOffset(0.42, 0.14, 0.125, chakraOff).dx) > 0.001);
});

test('Krishna: The Divine Journey timeline is continuous across all 9 scenes with valid India/Vrindavan geography', () => {
  assert.equal(JOURNEY_SCENES.length, 9);

  // Zero dead black gaps anywhere across [0..1]
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const active = evaluateJourneyTimeline(t);
    assert.ok(active.length >= 1, `Gap in journey timeline at t=${t}`);
    const maxOp = Math.max(...active.map((a) => a.opacity));
    assert.ok(maxOp > 0.45, `Too dim during transition at t=${t} (maxOp=${maxOp})`);
  }

  // Exact story ordering check at each scene midpoint
  const expectedIds = [
    'universe', 'earth', 'india', 'vrindavan', 'childhood',
    'demon', 'transform', 'revelation', 'finale',
  ];
  for (let i = 0; i < JOURNEY_SCENES.length; i++) {
    const s = JOURNEY_SCENES[i];
    const mid = (s.start + s.end) * 0.5;
    assert.equal(getPrimaryScene(mid).def.id, expectedIds[i], `Wrong primary scene at midpoint of ${expectedIds[i]}`);
  }

  // Geographic sanity checks for India silhouette & Vrindavan beacon
  assert.ok(pointInPolygon(VRINDAVAN_IN_INDIA.x, VRINDAVAN_IN_INDIA.y, INDIA_POLYGON), 'Vrindavan beacon must sit inside India polygon');
  assert.equal(classifyWorldLand(27.58, 77.70), 2, 'Vrindavan lat/lon must classify as India highlight (2)');
  assert.equal(classifyWorldLand(0, 0), 0, 'Atlantic equator must classify as ocean (0)');

  // Render check at 1280x960 reference size across all 9 scene midpoints
  const ctx = createMockCanvasContext();
  for (const s of JOURNEY_SCENES) {
    assert.doesNotThrow(() => {
      renderCreativeExperience({
        ctx,
        width: 1280,
        height: 960,
        t: (s.start + s.end) * 0.5,
        settings: {
          experienceId: 'krishna-divine-journey',
          customPhrase: '',
          languages: ['en', 'hi'],
          palette: 'signature',
          seasonMode: 'cycle',
          cameraOrbitSpeed: 1,
          particleScale: 1,
          beatReactive: true,
          showFooterMessage: false,
          footerMessage: '',
          interactiveBrush: false,
          backgroundColor: '#04050a',
          krishnaMotion: { ...DEFAULT_KRISHNA_MOTION },
        },
        beatEnergy: 0,
        glowIntensity: 0.75,
        quality: 'fast',
        exitDissolve: false,
        asciiGrid: null,
      });
    }, `Journey scene ${s.id} threw at 1280x960`);
  }
});
