import { clamp01, easeOutCubic } from './storyTimeline';

export interface ParticleSample {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  r: number;
  g: number;
  b: number;
  lum: number;
  delay: number;
  size: number;
  wobblePhase: number;
}

export interface ParticleFrameState {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  alpha: number;
  radius: number;
}

export interface PhotoCrossfadeState {
  canvasOpacity: number;
  imageOpacity: number;
  glowOpacity: number;
}

/** Deterministic PRNG (Mulberry32) so particle fields never flicker across renders */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Samples RGBA image pixels into luminous dust motes.
 * Arrival delays radiate softly outward from the portrait face zone (~50% X, 36% Y)
 * so the face coalesces first out of darkness, echoing the reference video's visual magic
 * without using any words or letters.
 */
export function buildParticlesFromPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  step = 4,
  seed = 137,
): ParticleSample[] {
  const rand = createSeededRandom(seed);
  const particles: ParticleSample[] = [];
  const safeStep = Math.max(2, Math.floor(step));

  const focalX = width * 0.5;
  const focalY = height * 0.36;
  const maxDist = Math.hypot(Math.max(focalX, width - focalX), Math.max(focalY, height - focalY)) || 1;

  for (let y = Math.floor(safeStep / 2); y < height; y += safeStep) {
    for (let x = Math.floor(safeStep / 2); x < width; x += safeStep) {
      const idx = (y * width + x) * 4;
      const a = rgba[idx + 3] ?? 255;
      if (a < 20) continue;

      const r = rgba[idx] ?? 0;
      const g = rgba[idx + 1] ?? 0;
      const b = rgba[idx + 2] ?? 0;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      // Skip near-pure black background speckles to keep contrast sculpted
      if (lum < 0.045) continue;

      const distRatio = Math.hypot(x - focalX, y - focalY) / maxDist;
      const angle = Math.atan2(y - focalY, x - focalX) + (rand() - 0.5) * 1.35;
      const spread = (42 + rand() * 145) * (0.4 + distRatio * 0.9);

      // Subtle organic jitter breaks up rigid grid-lines while staying faithful to facial features
      const jx = (rand() - 0.5) * safeStep * 0.65;
      const jy = (rand() - 0.5) * safeStep * 0.65;
      const tx = x + jx;
      const ty = y + jy;

      const sx = tx + Math.cos(angle) * spread + (rand() - 0.5) * 34;
      const sy = ty + Math.sin(angle) * spread - 14 + (rand() - 0.5) * 28;

      const delay = clamp01(distRatio * 0.25 + rand() * 0.15);
      const size = Math.max(1.05, safeStep * (0.36 + lum * 0.34));

      particles.push({
        tx,
        ty,
        sx,
        sy,
        r,
        g,
        b,
        lum,
        delay,
        size,
        wobblePhase: rand() * Math.PI * 2,
      });
    }
  }

  return particles;
}

/**
 * Evaluates a single luminous particle at normalized reveal progress p in [0, 1]:
 * - [0.00 -> 0.48]: Converges from dark ambient space in warm ivory-silver monochrome
 * - [0.46 -> 0.78]: Natural photograph color gently blooms across the settled particles
 * - [0.78 -> 1.00]: Holds full warmth while the crisp original photograph crossfades in
 */
export function computeParticleFrame(
  p: ParticleSample,
  progress: number,
): ParticleFrameState {
  const t = clamp01(progress);
  const moveWindow = 0.44;
  const moveRaw = clamp01((t - p.delay) / moveWindow);
  const moveEase = easeOutCubic(moveRaw);

  const drift = (1 - moveEase) * 6;
  const x = p.sx + (p.tx - p.sx) * moveEase + Math.sin(p.wobblePhase + t * 5) * drift;
  const y = p.sy + (p.ty - p.sy) * moveEase + Math.cos(p.wobblePhase + t * 4) * drift;

  // Color wave follows softly after monochrome assembly
  const colorStart = 0.44 + p.delay * 0.55;
  const colorBlend = easeOutCubic(clamp01((t - colorStart) / 0.28));

  // Warm archival silver-ivory monochrome tint
  const monoR = Math.min(255, Math.round(p.lum * 238 + 10));
  const monoG = Math.min(255, Math.round(p.lum * 224 + 8));
  const monoB = Math.min(255, Math.round(p.lum * 204 + 5));

  const r = Math.round(monoR + (p.r - monoR) * colorBlend);
  const g = Math.round(monoG + (p.g - monoG) * colorBlend);
  const b = Math.round(monoB + (p.b - monoB) * colorBlend);

  // Subtle fade-in as particles wake from darkness
  const alpha = clamp01(moveRaw * 1.45) * (0.42 + p.lum * 0.58);
  const radius = p.size * (0.8 + moveEase * 0.25);

  return { x, y, r, g, b, alpha, radius };
}

/**
 * Controls the seamless crossfade from luminous particles into the 100% original <img>.
 * Guarantees crisp untouched photograph (imageOpacity === 1, canvasOpacity === 0) at completion.
 */
export function computePhotoCrossfade(progress: number): PhotoCrossfadeState {
  const t = clamp01(progress);
  const imageOpacity = easeOutCubic(clamp01((t - 0.68) / 0.28));
  const canvasOpacity =
    t <= 0
      ? 0
      : t < 0.78
        ? clamp01(t / 0.08)
        : 1 - easeOutCubic(clamp01((t - 0.78) / 0.22));
  const glowOpacity = Math.sin(clamp01(t) * Math.PI) * 0.65 + imageOpacity * 0.35;

  return {
    canvasOpacity,
    imageOpacity,
    glowOpacity,
  };
}
