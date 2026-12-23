import { TextPortraitAnimationEngine } from '../engines/TextPortraitAnimationEngine.ts';
import { TextPortraitRenderer } from '../engines/TextPortraitRenderer.ts';
import { drawFooterMessage, drawRadialGlow } from './projection.ts';
import { clamp01, easeOutCubic, hash1, type CreativeExperienceContext } from './types.ts';

const animEngine = new TextPortraitAnimationEngine();
const rendererCache = new WeakMap<HTMLCanvasElement, TextPortraitRenderer>();

function getCachedTextRenderer(canvas: HTMLCanvasElement): TextPortraitRenderer {
  let r = rendererCache.get(canvas);
  if (!r) {
    r = new TextPortraitRenderer(canvas);
    rendererCache.set(canvas, r);
  }
  return r;
}

/**
 * Shared portrait experience renderer for both:
 *  - `love-letter-portrait`
 *  - `sorry-portrait`
 *
 * Strictly uses `TextPortraitGrid` (pure Unicode typography — NEVER raw photographs!).
 * Supports monochrome -> rich sampled colour sweep, interactive hover colour brush,
 * ambient floating multilingual phrases, and beating footer message.
 */
function renderPortraitExperience(
  ec: CreativeExperienceContext,
  variant: 'love' | 'sorry',
): void {
  const { ctx, width: w, height: h, t, normTime, textPortraitGrid, phrases, quality, glowIntensity, beatEnergy } = ec;
  const isSorry = variant === 'sorry';

  const bg = isSorry ? '#0c0508' : '#08050d';
  const accentRgb: [number, number, number] = isSorry ? [255, 72, 108] : [255, 118, 178];
  const accentCss = isSorry ? 'rgba(255,72,108,' : 'rgba(255,118,178,';

  if (textPortraitGrid && textPortraitGrid.words.length > 0) {
    const tRenderer = getCachedTextRenderer(ctx.canvas);
    const animState = animEngine.evaluate(
      t,
      textPortraitGrid,
      isSorry ? 'heartbeat-text' : 'color-reveal',
      isSorry ? 'center-out' : 'left-right',
      {
        duration: 10,
        revealFraction: 1.0,
        exitDissolve: ec.exitDissolve,
        subtleMotion: 0.45,
      },
    );

    // Base monochrome-to-colour progression synchronized across the full timeline.
    const sweepColorMix = clamp01(easeOutCubic(clamp01((t - 0.14) / 0.72)));

    tRenderer.render(
      textPortraitGrid,
      animState,
      glowIntensity * (1 + beatEnergy * 0.45),
      quality,
      {
        baseColorMix: sweepColorMix,
        hoverPoint: ec.settings.interactiveBrush ? ec.hoverPoint : null,
        accentRgb,
        isExport: w >= 1080 || h >= 1080,
      },
    );
  } else {
    // Graceful typographic fallback if user cleared the session photo.
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const px = Math.round(Math.min(w, h) * 0.045);
    ctx.font = `600 ${px}px ${ec.fontFamily}`;
    ctx.fillStyle = `${accentCss}0.85)`;
    ctx.fillText(isSorry ? 'Upload a portrait for Sorry Portrait' : 'Upload a portrait for Love Letter', w * 0.5, h * 0.46);
  }

  // Subtle romantic vignette + crimson/rose pulse aura around frame
  const pulsePhase = normTime * (isSorry ? 1.15 : 0.75);
  const lub = Math.exp(-Math.pow(((pulsePhase % 1) - 0.15) / 0.07, 2));
  const dub = Math.exp(-Math.pow(((pulsePhase % 1) - 0.34) / 0.09, 2)) * 0.65;
  const beat = (lub + dub) * (isSorry ? 1.0 : 0.55) + beatEnergy * 0.45;

  drawRadialGlow(
    ctx,
    w * 0.5,
    h * 0.46,
    Math.min(w, h) * (0.58 + beat * 0.08),
    `${accentCss}${(0.04 + beat * 0.08).toFixed(3)})`,
    'rgba(0,0,0,0)',
  );

  // Floating multilingual background words drifting gently around the frame margins.
  const floatCount = quality === 'high' ? 28 : quality === 'fast' ? 18 : 12;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const baseFont = Math.max(13, Math.round(Math.min(w, h) * 0.022));

  for (let i = 0; i < floatCount; i++) {
    const p = phrases[i % phrases.length];
    const side = i % 2 === 0 ? 0.10 + hash1(i * 3.7) * 0.18 : 0.72 + hash1(i * 5.9) * 0.18;
    const fx = side * w + Math.sin(normTime * 0.7 + i * 1.9) * w * 0.022;
    const speed = 0.06 + hash1(i * 11.3) * 0.05;
    const fyNorm = (hash1(i * 17.1) - normTime * speed) % 1;
    const fy = (fyNorm < 0 ? fyNorm + 1 : fyNorm) * h;
    const fade = Math.sin(clamp01(fy / h) * Math.PI);
    const sz = Math.round(baseFont * (0.72 + hash1(i * 23.3) * 0.55));
    ctx.font = `600 ${sz}px ${ec.fontFamily}`;
    ctx.direction = p.rtl ? 'rtl' : 'ltr';
    ctx.fillStyle = `${accentCss}${(fade * (0.28 + beat * 0.18) * clamp01(t * 2.5)).toFixed(3)})`;
    ctx.fillText(p.text, fx, fy);
  }
  ctx.direction = 'ltr';
  ctx.restore();

  // Interactive brush ring visual indicator when hovering during live preview
  if (ec.settings.interactiveBrush && ec.hoverPoint) {
    const hx = ec.hoverPoint.x * w;
    const hy = ec.hoverPoint.y * h;
    const hr = ec.hoverPoint.radius * Math.min(w, h);
    ctx.save();
    ctx.strokeStyle = `${accentCss}0.45)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Beating footer message ("please forgive me" for Sorry Portrait / "forever yours" for Love Letter)
  if (ec.settings.showFooterMessage) {
    const msg = ec.settings.footerMessage.trim() || (isSorry ? 'please forgive me' : 'forever yours');
    const footerAlpha = clamp01((t - 0.15) / 0.35) * (0.75 + beat * 0.25);
    const scale = 1 + beat * (isSorry ? 0.14 : 0.06);
    drawFooterMessage(
      ctx,
      w,
      h,
      msg,
      ec.fontFamily,
      isSorry ? '#ffd4df' : '#fde8f2',
      footerAlpha,
      scale,
      isSorry ? 'rgba(255,60,100,0.8)' : 'rgba(255,140,200,0.75)',
    );
  }
}

export function renderLoveLetterPortrait(ec: CreativeExperienceContext): void {
  renderPortraitExperience(ec, 'love');
}

export function renderSorryPortrait(ec: CreativeExperienceContext): void {
  renderPortraitExperience(ec, 'sorry');
}
