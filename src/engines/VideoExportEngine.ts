import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { renderCreativeExperience } from '../experiences/registry';
import {
  OUTPUT_DIMENSIONS,
  type AnimationSettings,
  type AsciiCellGrid,
  type AudioSettings,
  type ExperienceSettings,
  type ExportSettings,
  type GlowQuality,
  type RenderBackend,
  type TextPortraitGrid,
  type TextPortraitSettings,
  type TitleOverlaySettings,
} from '../types';
import { drawTitleOverlay } from '../utils/titleOverlay';
import { AnimationEngine } from './AnimationEngine';
import { createAsciiRenderer } from './AsciiRenderer';
import { probeAacAudioSupport, type AudioEngine } from './AudioEngine';
import { TextPortraitAnimationEngine } from './TextPortraitAnimationEngine';
import { TextPortraitRenderer } from './TextPortraitRenderer';

export interface ExportProgress {
  phase: 'preparing' | 'encoding' | 'muxing' | 'done' | 'cancelled' | 'error';
  encoder: 'webcodecs-h264' | 'mediarecorder-fallback';
  frame: number;
  totalFrames: number;
  percent: number;
  etaSeconds: number;
  message: string;
}

export interface ExportResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
  encoder: 'webcodecs-h264' | 'mediarecorder-fallback';
  codec: string;
  audioIncluded: boolean;
  width: number;
  height: number;
  fps: number;
  duration: number;
  frameCount: number;
}

export interface ExportCapabilities {
  webCodecsAvailable: boolean;
  supportedH264Codec: string | null;
  aacAudioSupported: boolean;
  mediaRecorderMime: string | null;
}

const H264_CANDIDATE_CODECS = [
  'avc1.640028', // High Profile Level 4.0 (supports 1080x1920 / 1920x1080 @ 30fps)
  'avc1.4d002a', // Main Profile Level 4.2
  'avc1.4d0028', // Main Profile Level 4.0
  'avc1.420028', // Baseline Profile Level 4.0
  'avc1.42001f', // Baseline Profile Level 3.1
];

export async function probeExportCapabilities(
  width = 1080,
  height = 1920,
  fps = 30,
  bitrate = 10_000_000,
): Promise<ExportCapabilities> {
  let webCodecsAvailable = false;
  let supportedH264Codec: string | null = null;

  if (typeof VideoEncoder === 'function' && typeof VideoFrame === 'function') {
    webCodecsAvailable = true;
    for (const codec of H264_CANDIDATE_CODECS) {
      try {
        const support = await VideoEncoder.isConfigSupported({
          codec,
          width,
          height,
          bitrate,
          framerate: fps,
          latencyMode: 'quality',
        });
        if (support.supported) {
          supportedH264Codec = codec;
          break;
        }
      } catch {
        // Try next profile.
      }
    }
  }

  let mediaRecorderMime: string | null = null;
  if (typeof MediaRecorder === 'function') {
    const mimes = [
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    for (const mime of mimes) {
      if (MediaRecorder.isTypeSupported(mime)) {
        mediaRecorderMime = mime;
        break;
      }
    }
  }

  const aacAudioSupported = await probeAacAudioSupport();

  return {
    webCodecsAvailable,
    supportedH264Codec,
    aacAudioSupported,
    mediaRecorderMime,
  };
}

/**
 * Deterministic local video exporter.
 * Renders every frame strictly from `AsciiCellGrid` via `AnimationEngine` on a dedicated
 * offscreen export canvas at exact 1080x1920 or 1920x1080 resolution.
 * The original photograph is NEVER passed to this engine.
 */
export class VideoExportEngine {
  private cancelled = false;

  public cancel(): void {
    this.cancelled = true;
  }

  public async exportVideo(
    grid: AsciiCellGrid,
    animSettings: AnimationSettings,
    exportSettings: ExportSettings,
    preferredBackend: RenderBackend,
    onProgress: (p: ExportProgress) => void,
    options?: {
      glowQuality?: GlowQuality;
      audioEngine?: AudioEngine;
      audioSettings?: AudioSettings;
      overlaySettings?: TitleOverlaySettings;
    },
  ): Promise<ExportResult> {
    this.cancelled = false;

    const { width, height } = OUTPUT_DIMENSIONS[exportSettings.aspectRatio];
    const fps = Math.max(15, Math.min(60, Math.round(exportSettings.fps)));
    const duration = Math.max(1, Math.min(60, exportSettings.duration));
    const totalFrames = Math.max(1, Math.round(duration * fps));
    const bitrate = Math.max(2, Math.min(30, exportSettings.bitrateMbps)) * 1_000_000;
    const glowQuality: GlowQuality = options?.glowQuality ?? 'high';
    const overlaySettings = options?.overlaySettings?.enabled &&
      (options.overlaySettings.title.trim() || options.overlaySettings.subtitle.trim())
      ? options.overlaySettings
      : undefined;

    const caps = await probeExportCapabilities(width, height, fps, bitrate);
    const wantsAudio = Boolean(
      exportSettings.includeAudio &&
      options?.audioEngine?.hasAudio() &&
      options?.audioSettings &&
      options.audioSettings.volume > 0.001,
    );
    const canMuxAudio = wantsAudio && caps.aacAudioSupported;

    // Offscreen dedicated canvas so the live preview stays smooth and uncorrupted.
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = width;
    exportCanvas.height = height;

    const { renderer } = createAsciiRenderer(exportCanvas, preferredBackend);
    renderer.resize(width, height);
    renderer.prepareGrid(grid);
    const animEngine = new AnimationEngine();

    const safePreset = animSettings.preset.replace(/[^a-z0-9-]/gi, '');
    const resTag = `${width}x${height}`;

    try {
      if (caps.webCodecsAvailable && caps.supportedH264Codec) {
        return await this.exportWithWebCodecs({
          codec: caps.supportedH264Codec,
          width,
          height,
          fps,
          bitrate,
          duration,
          totalFrames,
          grid,
          animSettings,
          animEngine,
          renderer,
          glowQuality,
          audioEngine: canMuxAudio ? options?.audioEngine : undefined,
          audioSettings: canMuxAudio ? options?.audioSettings : undefined,
          overlaySettings,
          exportCanvas,
          fileName: `pixelreveal-${safePreset}-${resTag}-${fps}fps.mp4`,
          onProgress,
        });
      }

      if (caps.mediaRecorderMime) {
        const isMp4 = caps.mediaRecorderMime.includes('mp4');
        const ext = isMp4 ? 'mp4' : 'webm';
        return await this.exportWithMediaRecorder({
          mimeType: caps.mediaRecorderMime,
          extension: ext,
          width,
          height,
          fps,
          bitrate,
          duration,
          totalFrames,
          grid,
          animSettings,
          animEngine,
          renderer,
          glowQuality,
          overlaySettings,
          exportCanvas,
          fileName: `pixelreveal-${safePreset}-${resTag}-${fps}fps.${ext}`,
          onProgress,
        });
      }

      throw new Error(
        'No local video encoder found (WebCodecs H.264 and MediaRecorder are unavailable). Try Chromium/Chrome/Edge for direct MP4 export.',
      );
    } finally {
      renderer.dispose();
    }
  }

  /**
   * Deterministic local video exporter for Text Portrait Studio.
   * Renders strictly from `TextPortraitGrid` + `TextPortraitAnimationEngine` — never a photo.
   * Reuses the exact same WebCodecs H.264 + AAC `mp4-muxer` pipeline and progress contract.
   */
  public async exportTextVideo(
    grid: TextPortraitGrid,
    textSettings: TextPortraitSettings,
    animSettings: AnimationSettings,
    exportSettings: ExportSettings,
    onProgress: (p: ExportProgress) => void,
    options?: {
      glowQuality?: GlowQuality;
      audioEngine?: AudioEngine;
      audioSettings?: AudioSettings;
      overlaySettings?: TitleOverlaySettings;
    },
  ): Promise<ExportResult> {
    this.cancelled = false;

    const { width, height } = OUTPUT_DIMENSIONS[exportSettings.aspectRatio];
    const fps = Math.max(15, Math.min(60, Math.round(exportSettings.fps)));
    const duration = Math.max(1, Math.min(60, exportSettings.duration));
    const totalFrames = Math.max(1, Math.round(duration * fps));
    const bitrate = Math.max(2, Math.min(30, exportSettings.bitrateMbps)) * 1_000_000;
    const glowQuality: GlowQuality = options?.glowQuality ?? 'fast';
    const overlaySettings = options?.overlaySettings?.enabled &&
      (options.overlaySettings.title.trim() || options.overlaySettings.subtitle.trim())
      ? options.overlaySettings
      : undefined;

    const caps = await probeExportCapabilities(width, height, fps, bitrate);
    const wantsAudio = Boolean(
      exportSettings.includeAudio &&
      options?.audioEngine?.hasAudio() &&
      options?.audioSettings &&
      options.audioSettings.volume > 0.001,
    );
    const canMuxAudio = wantsAudio && caps.aacAudioSupported;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = width;
    exportCanvas.height = height;
    const renderer = new TextPortraitRenderer(exportCanvas);
    renderer.resize(width, height);
    const textAnim = new TextPortraitAnimationEngine();

    const safePreset = textSettings.animPreset.replace(/[^a-z0-9-]/gi, '');
    const fileName = `pixelreveal-text-${safePreset}-${width}x${height}-${fps}fps.mp4`;

    if (!caps.webCodecsAvailable || !caps.supportedH264Codec) {
      throw new Error('Text Portrait MP4 export requires WebCodecs H.264 (Chrome/Edge/Chromium).');
    }

    const withAudio = canMuxAudio && Boolean(options?.audioEngine && options?.audioSettings);
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: 'avc', width, height },
      ...(withAudio
        ? { audio: { codec: 'aac' as const, numberOfChannels: 2, sampleRate: 48000 } }
        : {}),
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    });

    let encoderError: Error | null = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    encoder.configure({
      codec: caps.supportedH264Codec,
      width,
      height,
      bitrate,
      framerate: fps,
      latencyMode: 'quality',
    });

    const startMs = performance.now();
    const frameDurationUs = Math.round(1_000_000 / fps);
    const keyFrameInterval = fps;

    for (let i = 0; i < totalFrames; i++) {
      if (this.cancelled) {
        encoder.close();
        onProgress({
          phase: 'cancelled',
          encoder: 'webcodecs-h264',
          frame: i,
          totalFrames,
          percent: Math.round((i / totalFrames) * 100),
          etaSeconds: 0,
          message: 'Export cancelled.',
        });
        throw new Error('Export cancelled by user.');
      }
      if (encoderError) {
        encoder.close();
        throw encoderError;
      }

      const t = totalFrames <= 1 ? 1 : i / (totalFrames - 1);
      const energy = withAudio && options?.audioEngine && options?.audioSettings
        ? options.audioEngine.getEnergyAt(t * duration, options.audioSettings)
        : 0;
      const effectiveGlow = animSettings.glowIntensity * (1 + energy * 0.65);

      const state = textAnim.evaluate(
        t,
        grid,
        textSettings.animPreset,
        textSettings.direction,
        animSettings,
      );
      renderer.render(grid, state, effectiveGlow, glowQuality, { isExport: true });

      if (overlaySettings) {
        const ctx = exportCanvas.getContext('2d')!;
        drawTitleOverlay(ctx, width, height, t, overlaySettings, grid.fontFamily, animSettings.exitDissolve);
      }

      const frame = new VideoFrame(exportCanvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      encoder.encode(frame, { keyFrame: i % keyFrameInterval === 0 || i === totalFrames - 1 });
      frame.close();

      if (encoder.encodeQueueSize > 8) {
        await new Promise<void>((resolve) => {
          const check = () => {
            if (encoder.encodeQueueSize <= 3 || this.cancelled || encoderError) resolve();
            else setTimeout(check, 8);
          };
          check();
        });
      }

      if (i % 2 === 0 || i === totalFrames - 1) {
        const elapsedSec = (performance.now() - startMs) / 1000;
        const done = i + 1;
        const etaSeconds = Math.max(0, (totalFrames - done) / Math.max(0.01, done / Math.max(0.01, elapsedSec)));
        onProgress({
          phase: 'encoding',
          encoder: 'webcodecs-h264',
          frame: done,
          totalFrames,
          percent: Math.round((done / totalFrames) * 95),
          etaSeconds,
          message: `Encoding Text frame ${done} / ${totalFrames} (${width}×${height} H.264)…`,
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    await encoder.flush();
    encoder.close();

    let audioIncluded = false;
    if (withAudio && options?.audioEngine && options?.audioSettings) {
      onProgress({
        phase: 'muxing',
        encoder: 'webcodecs-h264',
        frame: totalFrames,
        totalFrames,
        percent: 96,
        etaSeconds: 0.4,
        message: 'Encoding & muxing AAC background audio…',
      });
      audioIncluded = await options.audioEngine.renderAndEncodeForExport(
        duration,
        options.audioSettings,
        (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      );
    }

    muxer.finalize();
    if (encoderError) throw encoderError;

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    onProgress({
      phase: 'done',
      encoder: 'webcodecs-h264',
      frame: totalFrames,
      totalFrames,
      percent: 100,
      etaSeconds: 0,
      message: `Exported ${fileName} (${(blob.size / (1024 * 1024)).toFixed(2)} MB${audioIncluded ? ' · AAC' : ''})`,
    });

    return {
      blob,
      fileName,
      mimeType: 'video/mp4',
      extension: 'mp4',
      encoder: 'webcodecs-h264',
      codec: caps.supportedH264Codec,
      audioIncluded,
      width,
      height,
      fps,
      duration,
      frameCount: totalFrames,
    };
  }

  /**
   * Deterministic local video exporter for all 12 Creative Experiences.
   * Reuses WebCodecs H.264 + AAC `mp4-muxer` pipeline with exact frame pacing.
   */
  public async exportExperienceVideo(
    experienceSettings: ExperienceSettings,
    animSettings: AnimationSettings,
    exportSettings: ExportSettings,
    onProgress: (p: ExportProgress) => void,
    options?: {
      glowQuality?: GlowQuality;
      audioEngine?: AudioEngine;
      audioSettings?: AudioSettings;
      overlaySettings?: TitleOverlaySettings;
      textPortraitGrid?: TextPortraitGrid | null;
      asciiGrid?: AsciiCellGrid | null;
      outputDims?: { width: number; height: number } | null;
    },
  ): Promise<ExportResult> {
    this.cancelled = false;

    const rawDims = options?.outputDims ?? OUTPUT_DIMENSIONS[exportSettings.aspectRatio];
    const width = Math.max(256, Math.round(rawDims.width / 2) * 2);
    const height = Math.max(256, Math.round(rawDims.height / 2) * 2);
    const fps = Math.max(15, Math.min(60, Math.round(exportSettings.fps)));
    const duration = Math.max(1, Math.min(60, exportSettings.duration));
    const totalFrames = Math.max(1, Math.round(duration * fps));
    const bitrate = Math.max(2, Math.min(30, exportSettings.bitrateMbps)) * 1_000_000;
    const glowQuality: GlowQuality = options?.glowQuality ?? 'high';
    const overlaySettings = options?.overlaySettings?.enabled &&
      (options.overlaySettings.title.trim() || options.overlaySettings.subtitle.trim())
      ? options.overlaySettings
      : undefined;

    const caps = await probeExportCapabilities(width, height, fps, bitrate);
    const wantsAudio = Boolean(
      exportSettings.includeAudio &&
      options?.audioEngine?.hasAudio() &&
      options?.audioSettings &&
      options.audioSettings.volume > 0.001,
    );
    const canMuxAudio = wantsAudio && caps.aacAudioSupported;

    if (!caps.webCodecsAvailable || !caps.supportedH264Codec) {
      throw new Error('Creative Experience MP4 export requires WebCodecs H.264 (Chrome/Edge/Chromium).');
    }

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = width;
    exportCanvas.height = height;
    const ctx = exportCanvas.getContext('2d', { alpha: false })!;

    const safeId = experienceSettings.experienceId.replace(/[^a-z0-9-]/gi, '');
    const fileName = `pixelreveal-exp-${safeId}-${width}x${height}-${fps}fps.mp4`;
    const withAudio = canMuxAudio && Boolean(options?.audioEngine && options?.audioSettings);

    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: 'avc', width, height },
      ...(withAudio
        ? { audio: { codec: 'aac' as const, numberOfChannels: 2, sampleRate: 48000 } }
        : {}),
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    });

    let encoderError: Error | null = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    encoder.configure({
      codec: caps.supportedH264Codec,
      width,
      height,
      bitrate,
      framerate: fps,
      latencyMode: 'quality',
    });

    const startMs = performance.now();
    const frameDurationUs = Math.round(1_000_000 / fps);
    const keyFrameInterval = fps;

    for (let i = 0; i < totalFrames; i++) {
      if (this.cancelled) {
        encoder.close();
        onProgress({
          phase: 'cancelled',
          encoder: 'webcodecs-h264',
          frame: i,
          totalFrames,
          percent: Math.round((i / totalFrames) * 100),
          etaSeconds: 0,
          message: 'Export cancelled.',
        });
        throw new Error('Export cancelled by user.');
      }
      if (encoderError) {
        encoder.close();
        throw encoderError;
      }

      const t = totalFrames <= 1 ? 1 : i / (totalFrames - 1);
      const energy = withAudio && options?.audioEngine && options?.audioSettings
        ? options.audioEngine.getEnergyAt(t * duration, options.audioSettings)
        : 0;

      renderCreativeExperience({
        ctx,
        width,
        height,
        t,
        settings: experienceSettings,
        beatEnergy: energy,
        glowIntensity: animSettings.glowIntensity,
        quality: glowQuality,
        exitDissolve: animSettings.exitDissolve,
        textPortraitGrid: options?.textPortraitGrid,
        asciiGrid: options?.asciiGrid,
        hoverPoint: null,
      });

      if (overlaySettings) {
        drawTitleOverlay(ctx, width, height, t, overlaySettings, "'Segoe UI', system-ui, sans-serif", animSettings.exitDissolve);
      }

      const frame = new VideoFrame(exportCanvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      encoder.encode(frame, { keyFrame: i % keyFrameInterval === 0 || i === totalFrames - 1 });
      frame.close();

      if (encoder.encodeQueueSize > 8) {
        await new Promise<void>((resolve) => {
          const check = () => {
            if (encoder.encodeQueueSize <= 3 || this.cancelled || encoderError) resolve();
            else setTimeout(check, 8);
          };
          check();
        });
      }

      if (i % 2 === 0 || i === totalFrames - 1) {
        const elapsedSec = (performance.now() - startMs) / 1000;
        const done = i + 1;
        const etaSeconds = Math.max(0, (totalFrames - done) / Math.max(0.01, done / Math.max(0.01, elapsedSec)));
        onProgress({
          phase: 'encoding',
          encoder: 'webcodecs-h264',
          frame: done,
          totalFrames,
          percent: Math.round((done / totalFrames) * 95),
          etaSeconds,
          message: `Encoding Experience frame ${done} / ${totalFrames} (${width}×${height} H.264)…`,
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    await encoder.flush();
    encoder.close();

    let audioIncluded = false;
    if (withAudio && options?.audioEngine && options?.audioSettings) {
      onProgress({
        phase: 'muxing',
        encoder: 'webcodecs-h264',
        frame: totalFrames,
        totalFrames,
        percent: 96,
        etaSeconds: 0.4,
        message: 'Encoding & muxing AAC background audio…',
      });
      audioIncluded = await options.audioEngine.renderAndEncodeForExport(
        duration,
        options.audioSettings,
        (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      );
    }

    muxer.finalize();
    if (encoderError) throw encoderError;

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    onProgress({
      phase: 'done',
      encoder: 'webcodecs-h264',
      frame: totalFrames,
      totalFrames,
      percent: 100,
      etaSeconds: 0,
      message: `Exported ${fileName} (${(blob.size / (1024 * 1024)).toFixed(2)} MB${audioIncluded ? ' · AAC' : ''})`,
    });

    return {
      blob,
      fileName,
      mimeType: 'video/mp4',
      extension: 'mp4',
      encoder: 'webcodecs-h264',
      codec: caps.supportedH264Codec,
      audioIncluded,
      width,
      height,
      fps,
      duration,
      frameCount: totalFrames,
    };
  }

  private async exportWithWebCodecs(opts: {
    codec: string;
    width: number;
    height: number;
    fps: number;
    bitrate: number;
    duration: number;
    totalFrames: number;
    grid: AsciiCellGrid;
    animSettings: AnimationSettings;
    animEngine: AnimationEngine;
    renderer: ReturnType<typeof createAsciiRenderer>['renderer'];
    glowQuality: GlowQuality;
    audioEngine?: AudioEngine;
    audioSettings?: AudioSettings;
    overlaySettings?: TitleOverlaySettings;
    exportCanvas: HTMLCanvasElement;
    fileName: string;
    onProgress: (p: ExportProgress) => void;
  }): Promise<ExportResult> {
    const {
      codec,
      width,
      height,
      fps,
      bitrate,
      duration,
      totalFrames,
      grid,
      animSettings,
      animEngine,
      renderer,
      glowQuality,
      audioEngine,
      audioSettings,
      overlaySettings,
      exportCanvas,
      fileName,
      onProgress,
    } = opts;

    // Optional lightweight 2D composite canvas (only allocated when title overlay is enabled).
    const compositeCanvas = overlaySettings ? document.createElement('canvas') : null;
    if (compositeCanvas) {
      compositeCanvas.width = width;
      compositeCanvas.height = height;
    }
    const compositeCtx = compositeCanvas ? compositeCanvas.getContext('2d')! : null;

    const withAudio = Boolean(audioEngine && audioSettings);

    onProgress({
      phase: 'preparing',
      encoder: 'webcodecs-h264',
      frame: 0,
      totalFrames,
      percent: 0,
      etaSeconds: 0,
      message: `Initializing H.264${withAudio ? ' + AAC' : ''} encoder (${codec}) at ${width}×${height}…`,
    });

    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: 'avc',
        width,
        height,
      },
      ...(withAudio
        ? {
            audio: {
              codec: 'aac' as const,
              numberOfChannels: 2,
              sampleRate: 48000,
            },
          }
        : {}),
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    });

    let encoderError: Error | null = null;

    const encoder = new VideoEncoder({
      output: (chunk, meta) => {
        muxer.addVideoChunk(chunk, meta);
      },
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });

    encoder.configure({
      codec,
      width,
      height,
      bitrate,
      framerate: fps,
      latencyMode: 'quality',
    });

    const startMs = performance.now();
    const frameDurationUs = Math.round(1_000_000 / fps);
    const keyFrameInterval = fps; // 1 keyframe per second for crisp seeking.

    for (let i = 0; i < totalFrames; i++) {
      if (this.cancelled) {
        encoder.close();
        onProgress({
          phase: 'cancelled',
          encoder: 'webcodecs-h264',
          frame: i,
          totalFrames,
          percent: Math.round((i / totalFrames) * 100),
          etaSeconds: 0,
          message: 'Export cancelled.',
        });
        throw new Error('Export cancelled by user.');
      }

      if (encoderError) {
        encoder.close();
        throw encoderError;
      }

      const t = totalFrames <= 1 ? 1 : i / (totalFrames - 1);
      const energy = audioEngine && audioSettings ? audioEngine.getEnergyAt(t * duration, audioSettings) : 0;
      const effectiveGlow = animSettings.glowIntensity * (1 + energy * 0.65);
      const instances = animEngine.evaluate(t, grid, animSettings);
      renderer.render(grid, instances, effectiveGlow, glowQuality);

      let sourceCanvas: HTMLCanvasElement = exportCanvas;
      if (compositeCanvas && compositeCtx && overlaySettings) {
        compositeCtx.drawImage(exportCanvas, 0, 0);
        drawTitleOverlay(
          compositeCtx,
          width,
          height,
          t,
          overlaySettings,
          grid.fontFamily,
          animSettings.exitDissolve,
        );
        sourceCanvas = compositeCanvas;
      }

      const timestampUs = i * frameDurationUs;
      const frame = new VideoFrame(sourceCanvas, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });

      const keyFrame = i % keyFrameInterval === 0 || i === totalFrames - 1;
      encoder.encode(frame, { keyFrame });
      frame.close();

      // Backpressure guard so encoder queue stays healthy and UI stays responsive.
      if (encoder.encodeQueueSize > 8) {
        await new Promise<void>((resolve) => {
          const check = () => {
            if (encoder.encodeQueueSize <= 3 || this.cancelled || encoderError) {
              resolve();
            } else {
              setTimeout(check, 8);
            }
          };
          check();
        });
      }

      // Yield briefly every few frames so the progress bar paints smoothly.
      if (i % 2 === 0 || i === totalFrames - 1) {
        const elapsedSec = (performance.now() - startMs) / 1000;
        const done = i + 1;
        const rate = done / Math.max(0.01, elapsedSec);
        const etaSeconds = Math.max(0, (totalFrames - done) / Math.max(0.01, rate));
        onProgress({
          phase: 'encoding',
          encoder: 'webcodecs-h264',
          frame: done,
          totalFrames,
          percent: Math.round((done / totalFrames) * 95),
          etaSeconds,
          message: `Encoding frame ${done} / ${totalFrames} (${width}×${height} H.264)…`,
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress({
      phase: 'muxing',
      encoder: 'webcodecs-h264',
      frame: totalFrames,
      totalFrames,
      percent: 97,
      etaSeconds: 0.2,
      message: 'Finalizing MP4 container…',
    });

    await encoder.flush();
    encoder.close();

    let audioIncluded = false;
    if (audioEngine && audioSettings) {
      onProgress({
        phase: 'muxing',
        encoder: 'webcodecs-h264',
        frame: totalFrames,
        totalFrames,
        percent: 96,
        etaSeconds: 0.4,
        message: 'Encoding & muxing AAC background audio…',
      });
      audioIncluded = await audioEngine.renderAndEncodeForExport(
        duration,
        audioSettings,
        (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      );
    }

    onProgress({
      phase: 'muxing',
      encoder: 'webcodecs-h264',
      frame: totalFrames,
      totalFrames,
      percent: 98,
      etaSeconds: 0.2,
      message: 'Finalizing MP4 container…',
    });

    muxer.finalize();

    if (encoderError) {
      throw encoderError;
    }

    const blob = new Blob([target.buffer], { type: 'video/mp4' });

    onProgress({
      phase: 'done',
      encoder: 'webcodecs-h264',
      frame: totalFrames,
      totalFrames,
      percent: 100,
      etaSeconds: 0,
      message: `Exported ${fileName} (${(blob.size / (1024 * 1024)).toFixed(2)} MB${audioIncluded ? ' · with AAC audio' : ''})`,
    });

    return {
      blob,
      fileName,
      mimeType: 'video/mp4',
      extension: 'mp4',
      encoder: 'webcodecs-h264',
      codec,
      audioIncluded,
      width,
      height,
      fps,
      duration,
      frameCount: totalFrames,
    };
  }

  private async exportWithMediaRecorder(opts: {
    mimeType: string;
    extension: 'mp4' | 'webm';
    width: number;
    height: number;
    fps: number;
    bitrate: number;
    duration: number;
    totalFrames: number;
    grid: AsciiCellGrid;
    animSettings: AnimationSettings;
    animEngine: AnimationEngine;
    renderer: ReturnType<typeof createAsciiRenderer>['renderer'];
    glowQuality: GlowQuality;
    overlaySettings?: TitleOverlaySettings;
    exportCanvas: HTMLCanvasElement;
    fileName: string;
    onProgress: (p: ExportProgress) => void;
  }): Promise<ExportResult> {
    const {
      mimeType,
      extension,
      width,
      height,
      fps,
      bitrate,
      duration,
      totalFrames,
      grid,
      animSettings,
      animEngine,
      renderer,
      glowQuality,
      overlaySettings,
      exportCanvas,
      fileName,
      onProgress,
    } = opts;

    const recordCanvas = overlaySettings ? document.createElement('canvas') : exportCanvas;
    if (overlaySettings) {
      recordCanvas.width = width;
      recordCanvas.height = height;
    }
    const recordCtx = overlaySettings ? recordCanvas.getContext('2d')! : null;

    const stream = recordCanvas.captureStream(0);
    const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: bitrate,
    });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const donePromise = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      recorder.onerror = () => reject(new Error('MediaRecorder encoding failed.'));
    });

    recorder.start();
    const frameIntervalMs = 1000 / fps;
    const startMs = performance.now();

    for (let i = 0; i < totalFrames; i++) {
      if (this.cancelled) {
        recorder.stop();
        stream.getTracks().forEach((tr) => tr.stop());
        throw new Error('Export cancelled by user.');
      }

      const t = totalFrames <= 1 ? 1 : i / (totalFrames - 1);
      const instances = animEngine.evaluate(t, grid, animSettings);
      renderer.render(grid, instances, animSettings.glowIntensity, glowQuality);
      if (recordCtx && overlaySettings) {
        recordCtx.drawImage(exportCanvas, 0, 0);
        drawTitleOverlay(
          recordCtx,
          width,
          height,
          t,
          overlaySettings,
          grid.fontFamily,
          animSettings.exitDissolve,
        );
      }

      if (track && typeof track.requestFrame === 'function') {
        track.requestFrame();
      }

      const elapsedSec = (performance.now() - startMs) / 1000;
      const done = i + 1;
      const etaSeconds = Math.max(0, (totalFrames - done) * (elapsedSec / done));
      onProgress({
        phase: 'encoding',
        encoder: 'mediarecorder-fallback',
        frame: done,
        totalFrames,
        percent: Math.round((done / totalFrames) * 96),
        etaSeconds,
        message: `Fallback recorder frame ${done} / ${totalFrames} (${extension.toUpperCase()})…`,
      });

      await new Promise((r) => setTimeout(r, frameIntervalMs));
    }

    recorder.stop();
    const blob = await donePromise;
    stream.getTracks().forEach((tr) => tr.stop());

    onProgress({
      phase: 'done',
      encoder: 'mediarecorder-fallback',
      frame: totalFrames,
      totalFrames,
      percent: 100,
      etaSeconds: 0,
      message: `Exported ${fileName} (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`,
    });

    return {
      blob,
      fileName,
      mimeType,
      extension,
      encoder: 'mediarecorder-fallback',
      codec: mimeType,
      audioIncluded: false,
      width,
      height,
      fps,
      duration,
      frameCount: totalFrames,
    };
  }
}

export function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
