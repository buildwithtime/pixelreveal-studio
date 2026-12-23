/**
 * Generates an in-memory stylized neon studio portrait canvas for instant demo preview.
 * This canvas is fed solely into ImageProcessingEngine and converted into ASCII characters;
 * it is never rendered directly to the preview or exported video.
 */
export function createSamplePortraitCanvas(width = 720, height = 1280): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const cx = width * 0.5;
  const cy = height * 0.44;

  // Deep studio backdrop with dual neon rim lights (cyan left, magenta/amber right).
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#070b18');
  bg.addColorStop(0.5, '#0b1024');
  bg.addColorStop(1, '#090714');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient halos behind subject silhouette.
  const leftHalo = ctx.createRadialGradient(width * 0.18, height * 0.38, 10, width * 0.18, height * 0.38, width * 0.65);
  leftHalo.addColorStop(0, 'rgba(34, 211, 238, 0.55)');
  leftHalo.addColorStop(0.5, 'rgba(14, 116, 144, 0.18)');
  leftHalo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftHalo;
  ctx.fillRect(0, 0, width, height);

  const rightHalo = ctx.createRadialGradient(width * 0.84, height * 0.42, 10, width * 0.84, height * 0.42, width * 0.62);
  rightHalo.addColorStop(0, 'rgba(244, 114, 182, 0.52)');
  rightHalo.addColorStop(0.45, 'rgba(192, 38, 211, 0.18)');
  rightHalo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rightHalo;
  ctx.fillRect(0, 0, width, height);

  // Shoulders & jacket.
  const shoulderGrad = ctx.createLinearGradient(cx - width * 0.42, height * 0.66, cx + width * 0.42, height * 0.98);
  shoulderGrad.addColorStop(0, '#1e90b8');
  shoulderGrad.addColorStop(0.32, '#1f294a');
  shoulderGrad.addColorStop(0.68, '#3b1d5e');
  shoulderGrad.addColorStop(1, '#d9468f');
  ctx.fillStyle = shoulderGrad;
  ctx.beginPath();
  ctx.moveTo(cx - width * 0.44, height * 1.02);
  ctx.quadraticCurveTo(cx - width * 0.4, height * 0.68, cx - width * 0.14, height * 0.64);
  ctx.lineTo(cx + width * 0.14, height * 0.64);
  ctx.quadraticCurveTo(cx + width * 0.4, height * 0.68, cx + width * 0.44, height * 1.02);
  ctx.closePath();
  ctx.fill();

  // Jacket collar highlights.
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.7)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx - width * 0.15, height * 0.64);
  ctx.lineTo(cx - width * 0.02, height * 0.94);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(249, 168, 212, 0.7)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx + width * 0.15, height * 0.64);
  ctx.lineTo(cx + width * 0.02, height * 0.94);
  ctx.stroke();

  // Neck.
  const neckGrad = ctx.createLinearGradient(cx - 58, height * 0.56, cx + 58, height * 0.68);
  neckGrad.addColorStop(0, '#38bdf8');
  neckGrad.addColorStop(0.35, '#d69e82');
  neckGrad.addColorStop(0.7, '#c06c64');
  neckGrad.addColorStop(1, '#e879a9');
  ctx.fillStyle = neckGrad;
  ctx.fillRect(cx - width * 0.075, cy + height * 0.12, width * 0.15, height * 0.14);

  // Under-chin shadow.
  const chinShadow = ctx.createRadialGradient(cx, cy + height * 0.15, 5, cx, cy + height * 0.15, width * 0.11);
  chinShadow.addColorStop(0, 'rgba(30, 14, 38, 0.75)');
  chinShadow.addColorStop(1, 'rgba(30, 14, 38, 0)');
  ctx.fillStyle = chinShadow;
  ctx.beginPath();
  ctx.ellipse(cx, cy + height * 0.155, width * 0.095, height * 0.04, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair volume silhouette.
  const hairGrad = ctx.createLinearGradient(cx - width * 0.25, cy - height * 0.24, cx + width * 0.25, cy + height * 0.14);
  hairGrad.addColorStop(0, '#22d3ee');
  hairGrad.addColorStop(0.28, '#172038');
  hairGrad.addColorStop(0.72, '#2d1948');
  hairGrad.addColorStop(1, '#f472b6');
  ctx.fillStyle = hairGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy - height * 0.035, width * 0.245, height * 0.205, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears.
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.ellipse(cx - width * 0.185, cy + height * 0.015, width * 0.026, height * 0.042, -0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f472b6';
  ctx.beginPath();
  ctx.ellipse(cx + width * 0.185, cy + height * 0.015, width * 0.026, height * 0.042, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Face oval with dramatic split cyan/warm-amber-magenta studio lighting.
  const faceGrad = ctx.createLinearGradient(cx - width * 0.18, cy - height * 0.14, cx + width * 0.18, cy + height * 0.14);
  faceGrad.addColorStop(0, '#67e8f9');
  faceGrad.addColorStop(0.26, '#f6cdb4');
  faceGrad.addColorStop(0.55, '#fde6d5');
  faceGrad.addColorStop(0.78, '#f0a2b8');
  faceGrad.addColorStop(1, '#e85d9e');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.moveTo(cx, cy - height * 0.165);
  ctx.bezierCurveTo(cx + width * 0.185, cy - height * 0.16, cx + width * 0.2, cy + height * 0.03, cx + width * 0.11, cy + height * 0.13);
  ctx.quadraticCurveTo(cx, cy + height * 0.195, cx - width * 0.11, cy + height * 0.13);
  ctx.bezierCurveTo(cx - width * 0.2, cy + height * 0.03, cx - width * 0.185, cy - height * 0.16, cx, cy - height * 0.165);
  ctx.closePath();
  ctx.fill();

  // Forehead highlight.
  const forehead = ctx.createRadialGradient(cx - width * 0.03, cy - height * 0.08, 8, cx - width * 0.02, cy - height * 0.08, width * 0.14);
  forehead.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  forehead.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = forehead;
  ctx.beginPath();
  ctx.ellipse(cx - width * 0.02, cy - height * 0.08, width * 0.12, height * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cheekbones warm / cool sculpting.
  const leftCheek = ctx.createRadialGradient(cx - width * 0.11, cy + height * 0.04, 6, cx - width * 0.11, cy + height * 0.04, width * 0.09);
  leftCheek.addColorStop(0, 'rgba(103, 232, 249, 0.52)');
  leftCheek.addColorStop(1, 'rgba(103, 232, 249, 0)');
  ctx.fillStyle = leftCheek;
  ctx.fillRect(cx - width * 0.22, cy - height * 0.02, width * 0.22, height * 0.16);

  const rightCheek = ctx.createRadialGradient(cx + width * 0.11, cy + height * 0.04, 6, cx + width * 0.11, cy + height * 0.04, width * 0.09);
  rightCheek.addColorStop(0, 'rgba(244, 114, 182, 0.58)');
  rightCheek.addColorStop(1, 'rgba(244, 114, 182, 0)');
  ctx.fillStyle = rightCheek;
  ctx.fillRect(cx, cy - height * 0.02, width * 0.22, height * 0.16);

  // Swept front hair fringe.
  const fringeGrad = ctx.createLinearGradient(cx - width * 0.2, cy - height * 0.2, cx + width * 0.2, cy - height * 0.06);
  fringeGrad.addColorStop(0, '#0ea5e9');
  fringeGrad.addColorStop(0.35, '#111827');
  fringeGrad.addColorStop(0.75, '#1e1b4b');
  fringeGrad.addColorStop(1, '#ec4899');
  ctx.fillStyle = fringeGrad;
  ctx.beginPath();
  ctx.moveTo(cx - width * 0.22, cy - height * 0.06);
  ctx.quadraticCurveTo(cx - width * 0.18, cy - height * 0.24, cx, cy - height * 0.235);
  ctx.quadraticCurveTo(cx + width * 0.2, cy - height * 0.23, cx + width * 0.22, cy - height * 0.04);
  ctx.quadraticCurveTo(cx + width * 0.09, cy - height * 0.14, cx - width * 0.03, cy - height * 0.115);
  ctx.quadraticCurveTo(cx - width * 0.14, cy - height * 0.135, cx - width * 0.22, cy - height * 0.06);
  ctx.closePath();
  ctx.fill();

  // Eyebrows.
  ctx.fillStyle = '#18182e';
  ctx.beginPath();
  ctx.moveTo(cx - width * 0.13, cy - height * 0.035);
  ctx.quadraticCurveTo(cx - width * 0.075, cy - height * 0.062, cx - width * 0.028, cy - height * 0.042);
  ctx.quadraticCurveTo(cx - width * 0.075, cy - height * 0.048, cx - width * 0.13, cy - height * 0.028);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + width * 0.13, cy - height * 0.035);
  ctx.quadraticCurveTo(cx + width * 0.075, cy - height * 0.062, cx + width * 0.028, cy - height * 0.042);
  ctx.quadraticCurveTo(cx + width * 0.075, cy - height * 0.048, cx + width * 0.13, cy - height * 0.028);
  ctx.closePath();
  ctx.fill();

  // Eyes (bright expressive highlights so ASCII portrait reads immediately!).
  const drawEye = (ex: number, ey: number, irisColor: string) => {
    // Soft socket shadow.
    ctx.fillStyle = 'rgba(28, 18, 42, 0.35)';
    ctx.beginPath();
    ctx.ellipse(ex, ey, width * 0.052, height * 0.026, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sclera.
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(ex, ey, width * 0.041, height * 0.017, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris.
    ctx.fillStyle = irisColor;
    ctx.beginPath();
    ctx.arc(ex, ey, width * 0.017, 0, Math.PI * 2);
    ctx.fill();

    // Pupil.
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(ex, ey, width * 0.0085, 0, Math.PI * 2);
    ctx.fill();

    // Catchlight.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - width * 0.006, ey - width * 0.006, width * 0.0055, 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line.
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(ex, ey, width * 0.044, height * 0.019, 0, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  };

  drawEye(cx - width * 0.078, cy - height * 0.004, '#0891b2');
  drawEye(cx + width * 0.078, cy - height * 0.004, '#be185d');

  // Nose bridge highlight & nostrils.
  const noseHighlight = ctx.createLinearGradient(cx, cy - height * 0.02, cx, cy + height * 0.068);
  noseHighlight.addColorStop(0, 'rgba(255,255,255,0.65)');
  noseHighlight.addColorStop(1, 'rgba(255,255,255,0.92)');
  ctx.fillStyle = noseHighlight;
  ctx.beginPath();
  ctx.moveTo(cx - width * 0.014, cy - height * 0.02);
  ctx.lineTo(cx + width * 0.014, cy - height * 0.02);
  ctx.lineTo(cx + width * 0.022, cy + height * 0.056);
  ctx.lineTo(cx - width * 0.022, cy + height * 0.056);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(42, 16, 44, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - width * 0.024, cy + height * 0.062, width * 0.014, height * 0.007, 0.25, 0, Math.PI * 2);
  ctx.ellipse(cx + width * 0.024, cy + height * 0.062, width * 0.014, height * 0.007, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Lips.
  const lipGrad = ctx.createLinearGradient(cx - width * 0.07, cy + height * 0.1, cx + width * 0.07, cy + height * 0.1);
  lipGrad.addColorStop(0, '#c0266e');
  lipGrad.addColorStop(0.5, '#fb7185');
  lipGrad.addColorStop(1, '#db2777');
  ctx.fillStyle = lipGrad;
  ctx.beginPath();
  ctx.moveTo(cx - width * 0.068, cy + height * 0.104);
  ctx.quadraticCurveTo(cx - width * 0.028, cy + height * 0.084, cx, cy + height * 0.094);
  ctx.quadraticCurveTo(cx + width * 0.028, cy + height * 0.084, cx + width * 0.068, cy + height * 0.104);
  ctx.quadraticCurveTo(cx, cy + height * 0.132, cx - width * 0.068, cy + height * 0.104);
  ctx.closePath();
  ctx.fill();

  // Lower lip sheen.
  ctx.fillStyle = 'rgba(255, 230, 240, 0.65)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + height * 0.112, width * 0.028, height * 0.007, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle futuristic glowing accents on backdrop to make particle assembly dazzle.
  const accentColors = ['#22d3ee', '#f472b6', '#a78bfa', '#38bdf8'];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const radX = width * (0.34 + ((i * 7) % 10) * 0.015);
    const radY = height * (0.28 + ((i * 11) % 10) * 0.014);
    ctx.fillStyle = accentColors[i % accentColors.length];
    ctx.globalAlpha = 0.32 + (i % 3) * 0.15;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * radX, cy + Math.sin(a) * radY, 4 + (i % 4) * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  return canvas;
}
