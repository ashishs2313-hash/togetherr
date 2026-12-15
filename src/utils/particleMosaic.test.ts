import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildParticlesFromPixels,
  computeParticleFrame,
  computePhotoCrossfade,
} from './particleMosaic';

test('buildParticlesFromPixels skips pure-black pixels and weights face zone earlier', () => {
  const width = 40;
  const height = 40;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      // Leave top-left corner pure black, fill rest with warm portrait tone
      const isBlack = x < 8 && y < 8;
      rgba[i] = isBlack ? 0 : 196;
      rgba[i + 1] = isBlack ? 0 : 148;
      rgba[i + 2] = isBlack ? 0 : 112;
      rgba[i + 3] = 255;
    }
  }

  const particles = buildParticlesFromPixels(rgba, width, height, 4, 42);
  assert.ok(particles.length > 50);
  assert.ok(particles.every((p) => !(p.tx < 8 && p.ty < 8)));

  const nearFace = particles.filter((p) => Math.hypot(p.tx - 20, p.ty - 14) < 8);
  const farCorner = particles.filter((p) => p.tx > 30 && p.ty > 30);
  const avgFaceDelay = nearFace.reduce((sum, p) => sum + p.delay, 0) / nearFace.length;
  const avgCornerDelay = farCorner.reduce((sum, p) => sum + p.delay, 0) / farCorner.length;
  assert.ok(avgFaceDelay < avgCornerDelay);
});

test('particle converges from dispersed start to exact target and shifts monochrome to color', () => {
  const sample = {
    tx: 120,
    ty: 160,
    sx: 40,
    sy: 90,
    r: 220,
    g: 110,
    b: 60,
    lum: 0.55,
    delay: 0.05,
    size: 2.2,
    wobblePhase: 0.5,
  };

  const early = computeParticleFrame(sample, 0.12);
  const settledMono = computeParticleFrame(sample, 0.45);
  const settledColor = computeParticleFrame(sample, 0.9);

  const earlyDist = Math.hypot(early.x - sample.tx, early.y - sample.ty);
  const settledDist = Math.hypot(settledColor.x - sample.tx, settledColor.y - sample.ty);
  assert.ok(settledDist < 0.01);
  assert.ok(earlyDist > 20);

  // Early settled state is close to monochrome (R, G, B close together), later matches true color
  const monoSpread = Math.abs(settledMono.r - settledMono.b);
  const colorSpread = Math.abs(settledColor.r - settledColor.b);
  assert.ok(colorSpread > monoSpread + 80);
  assert.equal(settledColor.r, sample.r);
  assert.equal(settledColor.g, sample.g);
  assert.equal(settledColor.b, sample.b);
});

test('photo crossfade settles cleanly to crisp original image at completion', () => {
  const start = computePhotoCrossfade(0);
  assert.equal(start.imageOpacity, 0);
  assert.equal(start.canvasOpacity, 0);

  const midParticles = computePhotoCrossfade(0.45);
  assert.equal(midParticles.canvasOpacity, 1);
  assert.equal(midParticles.imageOpacity, 0);

  const complete = computePhotoCrossfade(1);
  assert.equal(complete.imageOpacity, 1);
  assert.equal(complete.canvasOpacity, 0);
});
