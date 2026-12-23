import type { AsciiCellGrid, GlowQuality, InstanceBuffer, RenderBackend } from '../types';
import { buildGlyphAtlas, type GlyphAtlasMetrics } from './GlyphAtlas';

export interface AsciiRenderer {
  readonly backend: RenderBackend;
  readonly canvas: HTMLCanvasElement;
  resize(width: number, height: number): void;
  prepareGrid(grid: AsciiCellGrid): void;
  render(grid: AsciiCellGrid, instances: InstanceBuffer, glowIntensity: number, glowQuality?: GlowQuality): void;
  clear(): void;
  dispose(): void;
}

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;

// Unit quad corner in [-0.5, 0.5]
layout(location = 0) in vec2 aQuad;

// Per-instance attributes
layout(location = 1) in vec2 aPos;      // normalized [0..1] top-left origin
layout(location = 2) in vec2 aScale;    // scale multiplier
layout(location = 3) in float aRot;     // radians
layout(location = 4) in vec4 aColor;    // rgba [0..1]
layout(location = 5) in float aGlyph;   // glyph index in atlas
layout(location = 6) in float aGlow;    // glow boost [0..2.5]

uniform vec2 uCellSize;                 // base cell size in normalized [0..1]
uniform vec2 uAtlasGrid;                // (cols, rows)
uniform float uAtlasCount;
uniform float uGlyphScale;
uniform float uGlowMode;                // 0 = crisp glyph, 1 = soft halo pass
uniform vec2 uResolution;

out vec2 vUv;
out vec4 vColor;
out float vGlow;

void main() {
  // Rotate & scale unit quad in pixel space so characters never warp when rotating.
  vec2 basePx = uCellSize * uResolution * uGlyphScale;
  float haloExpand = uGlowMode > 0.5 ? (1.55 + min(aGlow, 2.0) * 0.65) : 1.0;
  vec2 localPx = aQuad * basePx * aScale * haloExpand;

  float c = cos(aRot);
  float s = sin(aRot);
  vec2 rotPx = vec2(localPx.x * c - localPx.y * s, localPx.x * s + localPx.y * c);

  vec2 centerPx = aPos * uResolution;
  vec2 finalPx = centerPx + rotPx;

  vec2 clip = (finalPx / uResolution) * 2.0 - 1.0;
  clip.y = -clip.y;
  gl_Position = vec4(clip, 0.0, 1.0);

  // Atlas UV lookup with tiny inset to prevent neighbor bleeding.
  float idx = clamp(floor(aGlyph + 0.5), 0.0, max(0.0, uAtlasCount - 1.0));
  float col = mod(idx, uAtlasGrid.x);
  float row = floor(idx / uAtlasGrid.x);
  vec2 uvLocal = aQuad + 0.5;
  float pad = 0.02;
  vec2 inset = mix(vec2(pad), vec2(1.0 - pad), uvLocal);
  vUv = (vec2(col, row) + inset) / uAtlasGrid;

  vColor = aColor;
  vGlow = aGlow;
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
in vec4 vColor;
in float vGlow;

uniform sampler2D uAtlas;
uniform vec2 uAtlasTexel;
uniform float uGlowMode;                // 0 = crisp glyph, 1 = 9-tap high bloom, 2 = fast 1-tap halo
uniform float uGlowIntensity;

out vec4 fragColor;

void main() {
  if (uGlowMode > 1.5) {
    // Ultra-fast 1-tap soft halo using only the ASCII glyph silhouette.
    float a = texture(uAtlas, vUv).a * 0.62;
    float alpha = a * vColor.a * vGlow * uGlowIntensity * 0.42;
    if (alpha < 0.005) discard;
    fragColor = vec4(vColor.rgb * (1.0 + vGlow * 0.25) * alpha, alpha);
    return;
  }

  if (uGlowMode > 0.5) {
    // Multi-tap soft glow halo using only ASCII glyph shapes.
    vec2 r = uAtlasTexel * 2.8;
    float a = 0.0;
    a += texture(uAtlas, vUv).a * 0.24;
    a += texture(uAtlas, vUv + vec2(r.x, 0.0)).a * 0.14;
    a += texture(uAtlas, vUv - vec2(r.x, 0.0)).a * 0.14;
    a += texture(uAtlas, vUv + vec2(0.0, r.y)).a * 0.14;
    a += texture(uAtlas, vUv - vec2(0.0, r.y)).a * 0.14;
    a += texture(uAtlas, vUv + r * 0.7).a * 0.05;
    a += texture(uAtlas, vUv - r * 0.7).a * 0.05;
    a += texture(uAtlas, vUv + vec2(r.x, -r.y) * 0.7).a * 0.05;
    a += texture(uAtlas, vUv + vec2(-r.x, r.y) * 0.7).a * 0.05;

    float alpha = a * vColor.a * vGlow * uGlowIntensity * 0.48;
    if (alpha < 0.004) discard;
    fragColor = vec4(vColor.rgb * (1.0 + vGlow * 0.25) * alpha, alpha);
    return;
  }

  float mask = texture(uAtlas, vUv).a;
  if (mask < 0.02) discard;

  float energy = 1.0 + max(0.0, vGlow - 0.15) * uGlowIntensity * 0.55;
  vec3 col = min(vec3(1.0), vColor.rgb * energy);
  float alpha = mask * vColor.a;
  fragColor = vec4(col, alpha);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Failed to create WebGL2 shader.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
    gl.deleteShader(shader);
    throw new Error(info);
  }
  return shader;
}

/**
 * High-performance WebGL2 instanced ASCII renderer.
 * Draws all moving/rotating/glowing ASCII glyphs in two tiny GPU instanced passes
 * (soft glow halo + crisp glyph foreground) with ZERO photographic textures ever uploaded.
 */
export class WebGL2AsciiRenderer implements AsciiRenderer {
  public readonly backend: RenderBackend = 'webgl2';
  public readonly canvas: HTMLCanvasElement;

  private gl: WebGL2RenderingContext;
  private program!: WebGLProgram;
  private vao!: WebGLVertexArrayObject;
  private quadBuffer!: WebGLBuffer;
  private posBuffer!: WebGLBuffer;
  private scaleBuffer!: WebGLBuffer;
  private rotBuffer!: WebGLBuffer;
  private colorBuffer!: WebGLBuffer;
  private glyphBuffer!: WebGLBuffer;
  private glowBuffer!: WebGLBuffer;
  private atlasTex!: WebGLTexture;

  private atlasMetrics: GlyphAtlasMetrics | null = null;
  private lastAtlasKey = '';
  private allocatedInstances = 0;

  private uniforms!: {
    uCellSize: WebGLUniformLocation | null;
    uAtlasGrid: WebGLUniformLocation | null;
    uAtlasCount: WebGLUniformLocation | null;
    uGlyphScale: WebGLUniformLocation | null;
    uGlowMode: WebGLUniformLocation | null;
    uGlowIntensity: WebGLUniformLocation | null;
    uResolution: WebGLUniformLocation | null;
    uAtlas: WebGLUniformLocation | null;
    uAtlasTexel: WebGLUniformLocation | null;
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private onContextRestored = (): void => {
    this.initResources();
    this.lastAtlasKey = '';
    this.allocatedInstances = 0;
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true, // Needed for instant PNG snapshots & deterministic export reads.
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 is not available in this browser.');
    }
    this.gl = gl;

    canvas.addEventListener('webglcontextlost', this.onContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored, false);

    this.initResources();
  }

  private initResources(): void {
    const gl = this.gl;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);

    const program = gl.createProgram();
    if (!program) throw new Error('Failed to create WebGL2 program.');
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program) || 'Unknown program link error';
      gl.deleteProgram(program);
      throw new Error(info);
    }

    this.program = program;
    this.uniforms = {
      uCellSize: gl.getUniformLocation(program, 'uCellSize'),
      uAtlasGrid: gl.getUniformLocation(program, 'uAtlasGrid'),
      uAtlasCount: gl.getUniformLocation(program, 'uAtlasCount'),
      uGlyphScale: gl.getUniformLocation(program, 'uGlyphScale'),
      uGlowMode: gl.getUniformLocation(program, 'uGlowMode'),
      uGlowIntensity: gl.getUniformLocation(program, 'uGlowIntensity'),
      uResolution: gl.getUniformLocation(program, 'uResolution'),
      uAtlas: gl.getUniformLocation(program, 'uAtlas'),
      uAtlasTexel: gl.getUniformLocation(program, 'uAtlasTexel'),
    };

    const vao = gl.createVertexArray();
    if (!vao) throw new Error('Failed to create VAO.');
    this.vao = vao;
    gl.bindVertexArray(vao);

    // Static quad (2 triangles covering [-0.5..0.5]).
    const quadVerts = new Float32Array([
      -0.5, -0.5, 0.5, -0.5, -0.5, 0.5,
      -0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
    ]);
    this.quadBuffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const makeInstBuffer = (loc: number, size: number): WebGLBuffer => {
      const buf = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(loc, 1);
      return buf;
    };

    this.posBuffer = makeInstBuffer(1, 2);
    this.scaleBuffer = makeInstBuffer(2, 2);
    this.rotBuffer = makeInstBuffer(3, 1);
    this.colorBuffer = makeInstBuffer(4, 4);
    this.glyphBuffer = makeInstBuffer(5, 1);
    this.glowBuffer = makeInstBuffer(6, 1);

    gl.bindVertexArray(null);

    this.atlasTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, w, h);
  }

  public prepareGrid(grid: AsciiCellGrid): void {
    const key = `${grid.atlasChars}::${grid.fontFamily}`;
    if (key === this.lastAtlasKey && this.atlasMetrics) return;

    this.lastAtlasKey = key;
    this.atlasMetrics = buildGlyphAtlas(grid.atlasChars, grid.fontFamily, 64);

    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlasMetrics.canvas);
  }

  private ensureInstanceBuffers(capacity: number): void {
    if (capacity <= this.allocatedInstances) return;
    const nextCap = Math.max(capacity, Math.ceil(this.allocatedInstances * 1.5), 1024);
    const gl = this.gl;

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, nextCap * 2 * 4, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.scaleBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, nextCap * 2 * 4, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.rotBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, nextCap * 4, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.colorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, nextCap * 4 * 4, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.glyphBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, nextCap * 4, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, nextCap * 4, gl.DYNAMIC_DRAW);

    this.allocatedInstances = nextCap;
  }

  public render(
    grid: AsciiCellGrid,
    instances: InstanceBuffer,
    glowIntensity: number,
    glowQuality: GlowQuality = 'high',
  ): void {
    const gl = this.gl;
    if (gl.isContextLost()) return;

    this.prepareGrid(grid);
    if (!this.atlasMetrics) return;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(grid.bgColor[0] / 255, grid.bgColor[1] / 255, grid.bgColor[2] / 255, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const count = instances.count;
    if (count <= 0) return;

    this.ensureInstanceBuffers(count);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances.positions.subarray(0, count * 2));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.scaleBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances.scales.subarray(0, count * 2));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.rotBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances.rotations.subarray(0, count));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.colorBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances.colors.subarray(0, count * 4));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.glyphBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances.glyphs.subarray(0, count));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances.glows.subarray(0, count));

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);

    gl.uniform1i(this.uniforms.uAtlas, 0);
    gl.uniform2f(this.uniforms.uCellSize, grid.cellNormW, grid.cellNormH);
    gl.uniform2f(this.uniforms.uAtlasGrid, this.atlasMetrics.cols, this.atlasMetrics.rows);
    gl.uniform1f(this.uniforms.uAtlasCount, this.atlasMetrics.count);
    gl.uniform1f(this.uniforms.uGlyphScale, grid.glyphScale);
    gl.uniform1f(this.uniforms.uGlowIntensity, glowIntensity);
    gl.uniform2f(this.uniforms.uResolution, this.canvas.width, this.canvas.height);
    gl.uniform2f(
      this.uniforms.uAtlasTexel,
      1 / this.atlasMetrics.canvas.width,
      1 / this.atlasMetrics.canvas.height,
    );

    // Pass 1: additive soft ASCII glow halo (skipped when glow is off or quality='off').
    if (glowIntensity > 0.02 && glowQuality !== 'off') {
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform1f(this.uniforms.uGlowMode, glowQuality === 'fast' ? 2.0 : 1.0);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
    }

    // Pass 2: crisp ASCII glyphs.
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(this.uniforms.uGlowMode, 0.0);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);

    gl.bindVertexArray(null);
  }

  public clear(): void {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(5 / 255, 7 / 255, 13 / 255, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  public dispose(): void {
    const gl = this.gl;
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    gl.deleteBuffer(this.quadBuffer);
    gl.deleteBuffer(this.posBuffer);
    gl.deleteBuffer(this.scaleBuffer);
    gl.deleteBuffer(this.rotBuffer);
    gl.deleteBuffer(this.colorBuffer);
    gl.deleteBuffer(this.glyphBuffer);
    gl.deleteBuffer(this.glowBuffer);
    gl.deleteTexture(this.atlasTex);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.program);
  }
}

/**
 * Automatic Canvas2D fallback renderer.
 * Draws the exact same animated instance arrays when WebGL2 is unavailable or disabled.
 */
export class Canvas2DAsciiRenderer implements AsciiRenderer {
  public readonly backend: RenderBackend = 'canvas2d';
  public readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize Canvas2D fallback context.');
    }
    this.ctx = ctx;
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  public prepareGrid(_grid: AsciiCellGrid): void {
    // No texture atlas needed in Canvas2D mode.
  }

  public render(
    grid: AsciiCellGrid,
    instances: InstanceBuffer,
    glowIntensity: number,
    glowQuality: GlowQuality = 'high',
  ): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.fillStyle = grid.bgHex;
    ctx.fillRect(0, 0, w, h);

    const count = instances.count;
    if (count <= 0) return;

    const basePxH = grid.cellNormH * h * grid.glyphScale;
    const fontSize = Math.max(4, Math.round(basePxH * 1.05));
    ctx.font = `700 ${fontSize}px ${grid.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const chars = grid.atlasChars;
    const maxGlyph = chars.length - 1;
    const pos = instances.positions;
    const scales = instances.scales;
    const rots = instances.rotations;
    const colors = instances.colors;
    const glyphs = instances.glyphs;
    const glows = instances.glows;

    for (let i = 0; i < count; i++) {
      const a = colors[i * 4 + 3];
      if (a <= 0.01) continue;

      const x = pos[i * 2] * w;
      const y = pos[i * 2 + 1] * h;
      const sx = scales[i * 2];
      const sy = scales[i * 2 + 1];
      const rot = rots[i];
      const gIdx = Math.max(0, Math.min(maxGlyph, Math.round(glyphs[i])));
      const ch = chars[gIdx];
      if (!ch || ch === ' ') continue;

      const glow = glowQuality === 'off' ? 0 : glows[i] * glowIntensity;
      const energy = 1 + Math.max(0, glow - 0.15) * 0.45;
      const r = Math.min(255, Math.round(colors[i * 4] * 255 * energy));
      const g = Math.min(255, Math.round(colors[i * 4 + 1] * 255 * energy));
      const b = Math.min(255, Math.round(colors[i * 4 + 2] * 255 * energy));

      ctx.fillStyle = `rgba(${r},${g},${b},${Math.min(1, a).toFixed(3)})`;
      if (glowQuality === 'high' && glow > 0.35 && count < 6000) {
        ctx.shadowColor = `rgb(${r},${g},${b})`;
        ctx.shadowBlur = Math.min(14, glow * 6);
      } else {
        ctx.shadowBlur = 0;
      }

      if (Math.abs(rot) > 0.005 || Math.abs(sx - 1) > 0.02 || Math.abs(sy - 1) > 0.02) {
        ctx.save();
        ctx.translate(x, y);
        if (Math.abs(rot) > 0.005) ctx.rotate(rot);
        ctx.scale(sx, sy);
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      } else {
        ctx.fillText(ch, x, y);
      }
    }

    ctx.shadowBlur = 0;
  }

  public clear(): void {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  public dispose(): void {
    // Nothing to release for Canvas2D.
  }
}

export function createAsciiRenderer(
  canvas: HTMLCanvasElement,
  preferred: RenderBackend = 'webgl2',
): { renderer: AsciiRenderer; fallbackReason?: string } {
  if (preferred === 'webgl2') {
    try {
      return { renderer: new WebGL2AsciiRenderer(canvas) };
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'WebGL2 initialization failed.';
      return {
        renderer: new Canvas2DAsciiRenderer(canvas),
        fallbackReason: reason,
      };
    }
  }
  return { renderer: new Canvas2DAsciiRenderer(canvas) };
}
