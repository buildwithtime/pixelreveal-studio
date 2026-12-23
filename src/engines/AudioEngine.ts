import type { AudioSettings, AudioTrackMeta } from '../types.ts';

const SUPPORTED_AUDIO_EXTENSIONS = /\.(mp3|wav|m4a|ogg|aac|webm)$/i;
const EXPORT_SAMPLE_RATE = 48000;
const EXPORT_CHANNELS = 2;
const EXPORT_BITRATE = 128_000;

export async function probeAacAudioSupport(): Promise<boolean> {
  if (typeof AudioEncoder !== 'function' || typeof AudioData !== 'function') {
    return false;
  }
  try {
    const support = await AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2',
      sampleRate: EXPORT_SAMPLE_RATE,
      numberOfChannels: EXPORT_CHANNELS,
      bitrate: EXPORT_BITRATE,
    });
    return Boolean(support.supported);
  } catch {
    return false;
  }
}

/**
 * Local-only optional background audio engine.
 * - Decodes uploaded audio strictly in browser memory (no uploads).
 * - Syncs preview playback with the ASCII animation transport.
 * - Renders trimmed/faded 48 kHz stereo PCM offline and encodes to AAC-LC via WebCodecs.
 */
export class AudioEngine {
  private audioCtx: AudioContext | null = null;
  private buffer: AudioBuffer | null = null;
  private meta: AudioTrackMeta | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private isPlaying = false;

  public static isSupportedFile(file: File): boolean {
    if (file.type.startsWith('audio/')) return true;
    return SUPPORTED_AUDIO_EXTENSIONS.test(file.name);
  }

  public hasAudio(): boolean {
    return this.buffer !== null;
  }

  public getMeta(): AudioTrackMeta | null {
    return this.meta;
  }

  private ensureContext(): AudioContext {
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new Ctx();
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.connect(this.audioCtx.destination);
    }
    return this.audioCtx;
  }

  public async loadFile(file: File): Promise<AudioTrackMeta> {
    if (!AudioEngine.isSupportedFile(file)) {
      throw new Error('Unsupported audio format. Use MP3, WAV, M4A, OGG, AAC, or WEBM.');
    }
    this.stopPreview();
    const ctx = this.ensureContext();
    const raw = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(raw);

    // Compute 72 normalized waveform bars for lightweight UI preview.
    const bins = 72;
    const ch0 = decoded.getChannelData(0);
    const step = Math.max(1, Math.floor(ch0.length / bins));
    const peaks: number[] = [];
    let maxPeak = 0.001;
    for (let b = 0; b < bins; b++) {
      let peak = 0;
      const start = b * step;
      const end = Math.min(ch0.length, start + step);
      const stride = Math.max(1, Math.floor((end - start) / 128));
      for (let i = start; i < end; i += stride) {
        const v = Math.abs(ch0[i]);
        if (v > peak) peak = v;
      }
      peaks.push(peak);
      if (peak > maxPeak) maxPeak = peak;
    }
    for (let b = 0; b < peaks.length; b++) {
      peaks[b] = Number((peaks[b] / maxPeak).toFixed(3));
    }

    // Compute deterministic 30 Hz RMS envelope for beat-reactive ASCII glow.
    const energyRateHz = 30;
    const totalEnergyBins = Math.max(1, Math.ceil(decoded.duration * energyRateHz));
    const energyBins = new Float32Array(totalEnergyBins);
    const winSamples = Math.max(1, Math.floor(decoded.sampleRate / energyRateHz));
    let maxRms = 0.0001;
    for (let b = 0; b < totalEnergyBins; b++) {
      const start = b * winSamples;
      const end = Math.min(ch0.length, start + winSamples);
      const stride = Math.max(1, Math.floor((end - start) / 160));
      let sumSq = 0;
      let count = 0;
      for (let i = start; i < end; i += stride) {
        const s = ch0[i];
        sumSq += s * s;
        count++;
      }
      const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
      energyBins[b] = rms;
      if (rms > maxRms) maxRms = rms;
    }
    // Smooth gently (fast attack, soft release) and normalize to [0..1].
    let prev = 0;
    for (let b = 0; b < totalEnergyBins; b++) {
      const norm = Math.min(1, energyBins[b] / maxRms);
      prev = norm > prev ? norm * 0.72 + prev * 0.28 : norm * 0.28 + prev * 0.72;
      energyBins[b] = prev;
    }

    this.buffer = decoded;
    this.meta = {
      fileName: file.name,
      duration: decoded.duration,
      sampleRate: decoded.sampleRate,
      channels: decoded.numberOfChannels,
      peaks,
      energyBins,
      energyRateHz,
    };
    return this.meta;
  }

  /**
   * Returns normalized [0..1] audio energy at a given playback time (seconds).
   * Pure deterministic lookup so preview and MP4 export match frame-for-frame.
   */
  public getEnergyAt(timelineSec: number, settings: AudioSettings): number {
    if (!this.meta || !settings.beatReactive) return 0;
    const sampleSec = Math.max(0, settings.startOffset + timelineSec);
    const idx = Math.floor(sampleSec * this.meta.energyRateHz);
    if (idx < 0 || idx >= this.meta.energyBins.length) return 0;
    return this.meta.energyBins[idx];
  }

  public startPreview(timelineSec: number, totalDurationSec: number, settings: AudioSettings): void {
    this.stopPreview();
    if (!this.buffer || settings.muted || settings.volume <= 0.001) return;

    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const src = ctx.createBufferSource();
    src.buffer = this.buffer;

    const gain = this.gainNode!;
    gain.gain.setValueAtTime(Math.max(0, Math.min(1, settings.volume)), ctx.currentTime);
    src.connect(gain);

    const startOffset = Math.max(0, Math.min(this.buffer.duration - 0.05, settings.startOffset + timelineSec));
    const remaining = Math.max(0.05, Math.min(this.buffer.duration - startOffset, totalDurationSec - timelineSec));
    if (remaining <= 0.05) return;

    src.start(0, startOffset, remaining);
    this.activeSource = src;
    this.isPlaying = true;
    src.onended = () => {
      if (this.activeSource === src) {
        this.activeSource = null;
        this.isPlaying = false;
      }
    };
  }

  public updateVolume(settings: AudioSettings): void {
    if (!this.gainNode || !this.audioCtx) return;
    const target = settings.muted ? 0 : Math.max(0, Math.min(1, settings.volume));
    this.gainNode.gain.setTargetAtTime(target, this.audioCtx.currentTime, 0.02);
  }

  public stopPreview(): void {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
      } catch {
        // Ignore if already ended.
      }
      this.activeSource.disconnect();
      this.activeSource = null;
    }
    this.isPlaying = false;
  }

  public previewIsPlaying(): boolean {
    return this.isPlaying;
  }

  /**
   * Renders the trimmed, volume-scaled, faded audio offline to 48 kHz stereo
   * and encodes into AAC-LC chunks ready for `mp4-muxer.addAudioChunk`.
   */
  public async renderAndEncodeForExport(
    durationSec: number,
    settings: AudioSettings,
    onChunk: (chunk: EncodedAudioChunk, meta?: EncodedAudioChunkMetadata) => void,
  ): Promise<boolean> {
    if (!this.buffer || settings.volume <= 0.001) return false;
    const supported = await probeAacAudioSupport();
    if (!supported) return false;

    const totalFrames = Math.max(1024, Math.ceil(durationSec * EXPORT_SAMPLE_RATE));
    const offline = new OfflineAudioContext(EXPORT_CHANNELS, totalFrames, EXPORT_SAMPLE_RATE);

    const src = offline.createBufferSource();
    src.buffer = this.buffer;

    const gain = offline.createGain();
    const vol = Math.max(0, Math.min(1, settings.volume));
    gain.gain.setValueAtTime(settings.fadeIn ? 0.0001 : vol, 0);
    if (settings.fadeIn) {
      gain.gain.linearRampToValueAtTime(vol, Math.min(0.4, durationSec * 0.25));
    }
    if (settings.fadeOut && durationSec > 0.6) {
      const fadeStart = Math.max(0.2, durationSec - Math.min(0.75, durationSec * 0.25));
      gain.gain.setValueAtTime(vol, fadeStart);
      gain.gain.linearRampToValueAtTime(0.0001, durationSec);
    }

    src.connect(gain);
    gain.connect(offline.destination);

    const offset = Math.max(0, Math.min(this.buffer.duration - 0.01, settings.startOffset));
    const playLen = Math.min(durationSec, Math.max(0.01, this.buffer.duration - offset));
    src.start(0, offset, playLen);

    const rendered = await offline.startRendering();

    let encErr: Error | null = null;
    const encoder = new AudioEncoder({
      output: (chunk, meta) => onChunk(chunk, meta),
      error: (err) => {
        encErr = err instanceof Error ? err : new Error(String(err));
      },
    });

    encoder.configure({
      codec: 'mp4a.40.2',
      sampleRate: EXPORT_SAMPLE_RATE,
      numberOfChannels: EXPORT_CHANNELS,
      bitrate: EXPORT_BITRATE,
    });

    const left = rendered.getChannelData(0);
    const right = rendered.numberOfChannels > 1 ? rendered.getChannelData(1) : left;
    const chunkFrames = 1024;

    for (let pos = 0; pos < rendered.length; pos += chunkFrames) {
      if (encErr) {
        encoder.close();
        throw encErr;
      }
      const len = Math.min(chunkFrames, rendered.length - pos);
      const planar = new Float32Array(len * EXPORT_CHANNELS);
      planar.set(left.subarray(pos, pos + len), 0);
      planar.set(right.subarray(pos, pos + len), len);

      const timestampUs = Math.round((pos / EXPORT_SAMPLE_RATE) * 1_000_000);
      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: EXPORT_SAMPLE_RATE,
        numberOfFrames: len,
        numberOfChannels: EXPORT_CHANNELS,
        timestamp: timestampUs,
        data: planar,
      });
      encoder.encode(audioData);
      audioData.close();
    }

    await encoder.flush();
    encoder.close();
    if (encErr) throw encErr;
    return true;
  }

  public clear(): void {
    this.stopPreview();
    this.buffer = null;
    this.meta = null;
  }

  public dispose(): void {
    this.clear();
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
      this.gainNode = null;
    }
  }
}
