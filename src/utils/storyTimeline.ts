export const PHOTO_ONE_SRC = '/assets/aistudio/IMG-20261029-WA0012_66d491ca.jpg';
export const PHOTO_TWO_SRC = '/assets/aistudio/IMG-20260430-WA0007_4cdc29fb.jpg';

export const TRANSITION_SENTENCE =
  "If I had to find my way through life all over again, I'd still find my way to you.";

export const SENTENCE_WORDS = TRANSITION_SENTENCE.split(' ');

export type StoryPhase =
  | 'photo1'
  | 'transition'
  | 'letter'
  | 'divider'
  | 'photo2'
  | 'complete';

export const SCROLL_CUES = {
  // Act 1: First photograph zoom, depth, upward scroll parallax
  photo1ParallaxStart: 0.0,
  photo1ParallaxEnd: 0.32,
  stageShiftStart: 0.12,
  stageShiftEnd: 0.31,

  // Act 2: Surrounding darkening, cross-screen golden particles, floating glass-letter
  darkenStart: 0.14,
  darkenPeak: 0.34,
  darkenFadeStart: 0.80,
  darkenFadeEnd: 0.96,

  particleFlowStart: 0.12,
  particleFlowEnd: 0.72,

  letterBoxStart: 0.23,
  letterBoxEnd: 0.35,
  borderDrawStart: 0.27,
  borderDrawEnd: 0.45,

  sentenceStart: 0.32,
  sentenceEnd: 0.55,

  dividerStart: 0.50,
  dividerEnd: 0.61,

  // Act 3: Second photograph luminous particle convergence -> color bloom -> sharp climax
  photo2Start: 0.59,
  photo2End: 0.94,
  lightSweepStart: 0.78,
  lightSweepEnd: 0.93,

  completeAt: 0.96,
} as const;

export const OPENING_REVEAL_SECONDS = 3.4;
export const AUTO_SCROLL_DURATION_SECONDS = 22;

/** Frame-rate independent smooth scrub step with gentle max velocity so fast flicks feel cinematic */
export function stepSmoothScroll(
  current: number,
  target: number,
  dtSec: number,
): number {
  const diff = target - current;
  if (Math.abs(diff) < 0.00035) return target;
  const safeDt = Math.min(0.05, Math.max(0.001, dtSec));
  // Smooth exponential damping (~GSAP scrub: 1.35 feel)
  const factor = 1 - Math.exp(-safeDt * 5.2);
  let delta = diff * factor;
  // Soft velocity ceiling prevents harsh single-frame teleports on fast trackpad flicks
  const maxStep = safeDt * 0.52;
  if (delta > maxStep) delta = maxStep;
  if (delta < -maxStep) delta = -maxStep;
  return clamp01(current + delta);
}

export interface ScrollStoryState {
  scrollProgress: number;
  phase: StoryPhase;

  // Act 1: Photo 1
  photo1RevealProgress: number;
  photo1Zoom: number;
  photo1ParallaxY: number;
  photo1DesktopOpacity: number;
  photo1MobileOpacity: number;
  stageShiftProgress: number;

  // Act 2: Atmosphere & Glass-Letter
  darkeningVeil: number;
  goldenFlowIntensity: number;
  letterBoxProgress: number;
  letterBoxBlurPx: number;
  letterBoxTranslateY: number;
  letterBorderDraw: number;
  letterMobileExitProgress: number;
  sentenceProgress: number;
  wordProgresses: number[];
  dividerProgress: number;

  // Act 3: Photo 2 emotional climax
  photo2Progress: number;
  photo2RevealMask: number;
  photo2BlurPx: number;
  photo2ZoomScale: number;
  photo2LightSweep: number;
  photo2ParticleShimmer: number;

  isComplete: boolean;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeInOutSine(t: number): number {
  const x = clamp01(t);
  return (1 - Math.cos(Math.PI * x)) / 2;
}

export function rangeProgress(value: number, start: number, end: number): number {
  if (end <= start) return value >= end ? 1 : 0;
  return clamp01((value - start) / (end - start));
}

export function evaluateScrollStory(
  rawScrollProgress: number,
  openingProgress = 1,
  reducedMotion = false,
): ScrollStoryState {
  const s = clamp01(rawScrollProgress);

  if (reducedMotion) {
    return {
      scrollProgress: 1,
      phase: 'complete',
      photo1RevealProgress: 1,
      photo1Zoom: 1,
      photo1ParallaxY: 0,
      photo1DesktopOpacity: 1,
      photo1MobileOpacity: 1,
      stageShiftProgress: 1,
      darkeningVeil: 0,
      goldenFlowIntensity: 0,
      letterBoxProgress: 1,
      letterBoxBlurPx: 0,
      letterBoxTranslateY: 0,
      letterBorderDraw: 1,
      letterMobileExitProgress: 0,
      sentenceProgress: 1,
      wordProgresses: SENTENCE_WORDS.map(() => 1),
      dividerProgress: 1,
      photo2Progress: 1,
      photo2RevealMask: 1,
      photo2BlurPx: 0,
      photo2ZoomScale: 1,
      photo2LightSweep: 1,
      photo2ParticleShimmer: 0,
      isComplete: true,
    };
  }

  // Once the user scrolls even slightly, ensure Photo 1 settles crisply into full clarity
  const photo1RevealProgress = clamp01(Math.max(openingProgress, s * 10));

  // Act 1: Cinematic zoom & upward scroll-linked parallax
  const p1Move = easeInOutSine(
    rangeProgress(s, SCROLL_CUES.photo1ParallaxStart, SCROLL_CUES.photo1ParallaxEnd),
  );
  // Subtle zoom-in while scrolling, then eases back gently as the final balanced tableau forms
  const finalBalance = easeInOutSine(rangeProgress(s, 0.82, 0.98));
  const photo1Zoom = 1 + p1Move * 0.062 * (1 - finalBalance * 0.72);
  const photo1ParallaxY =
    p1Move === 0 ? 0 : -p1Move * 44 * (1 - finalBalance * 0.82);

  const stageShiftProgress = easeInOutCubic(
    rangeProgress(s, SCROLL_CUES.stageShiftStart, SCROLL_CUES.stageShiftEnd),
  );

  // On desktop, Photo 1 softly recedes slightly during the intimate glass-letter focus, then warms back for the finale
  const darkenIn = easeInOutSine(
    rangeProgress(s, SCROLL_CUES.darkenStart, SCROLL_CUES.darkenPeak),
  );
  const darkenOut = easeInOutSine(
    rangeProgress(s, SCROLL_CUES.darkenFadeStart, SCROLL_CUES.darkenFadeEnd),
  );
  const darkeningVeil = clamp01(darkenIn * (1 - darkenOut * 0.62));

  const photo1DesktopOpacity = 1 - darkeningVeil * 0.28;
  // On mobile sticky cinema stage, Photo 1 lifts cleanly out of center as the letter arrives
  const photo1MobileExit = easeInOutCubic(rangeProgress(s, 0.17, 0.30));
  const photo1MobileOpacity = 1 - photo1MobileExit;

  // Subtle flowing golden particles sweep across during the transition & early climax
  const flowRise = easeOutCubic(rangeProgress(s, SCROLL_CUES.particleFlowStart, 0.34));
  const flowFade = easeInOutSine(rangeProgress(s, 0.64, 0.90));
  const goldenFlowIntensity = clamp01(flowRise * (1 - flowFade * 0.65));

  // Act 2: Floating glass-letter box emergence (blur -> sharp, upward drift, gold border drawing)
  const letterBoxProgress = easeOutCubic(
    rangeProgress(s, SCROLL_CUES.letterBoxStart, SCROLL_CUES.letterBoxEnd),
  );
  const letterBoxBlurPx = (1 - letterBoxProgress) * 12;
  const letterBoxTranslateY = (1 - letterBoxProgress) * 32;
  const letterBorderDraw = easeInOutCubic(
    rangeProgress(s, SCROLL_CUES.borderDrawStart, SCROLL_CUES.borderDrawEnd),
  );

  // On mobile sticky stage, the letter glides gently upward out of frame as Photo 2 reaches climax
  const letterMobileExitProgress = easeInOutCubic(rangeProgress(s, 0.62, 0.74));

  // Word-by-word sentence reveal with natural breathing pause at the comma ("again,")
  const sentenceProgress = rangeProgress(
    s,
    SCROLL_CUES.sentenceStart,
    SCROLL_CUES.sentenceEnd,
  );
  const totalWords = SENTENCE_WORDS.length;
  const wordWindow = 0.22;
  const commaIndex = SENTENCE_WORDS.findIndex((word) => word.endsWith(','));
  const wordProgresses = SENTENCE_WORDS.map((_, index) => {
    const baseRatio = index / Math.max(1, totalWords - 1);
    const clausePause = commaIndex >= 0 && index > commaIndex ? 0.08 : 0;
    const wordStart = Math.min(0.78, baseRatio * (1 - wordWindow - 0.08) + clausePause);
    const local = clamp01((sentenceProgress - wordStart) / wordWindow);
    return easeOutCubic(local);
  });

  // Thin golden horizontal divider drawing smoothly from the centre outward
  const dividerProgress = easeInOutCubic(
    rangeProgress(s, SCROLL_CUES.dividerStart, SCROLL_CUES.dividerEnd),
  );

  // Act 3: Emotional climax — Photo 2 masked + blurred -> golden light sweep -> crystal sharp zoom-out
  const photo2Progress = rangeProgress(s, SCROLL_CUES.photo2Start, SCROLL_CUES.photo2End);
  const photo2RevealMask = easeInOutCubic(clamp01(photo2Progress * 1.18));
  // Transitions from dreamy 18px blur to razor-sharp 0px
  const photo2BlurPx = (1 - easeOutCubic(clamp01((photo2Progress - 0.06) / 0.78))) * 18;
  // Gentle cinematic zoom-out (1.11 -> 1.00) as the portrait reveals
  const photo2ZoomScale = 1 + (1 - easeOutCubic(photo2Progress)) * 0.11;
  // Warm golden light sweep gliding across Photo 2
  const photo2LightSweep = easeInOutSine(
    rangeProgress(s, SCROLL_CUES.lightSweepStart, SCROLL_CUES.lightSweepEnd),
  );
  // Subtle luminous particle veil dissolving as sharpness locks in
  const photo2ParticleShimmer =
    photo2Progress <= 0 || photo2Progress >= 0.96
      ? 0
      : Math.sin(clamp01(photo2Progress / 0.96) * Math.PI);

  let phase: StoryPhase = 'photo1';
  if (s >= SCROLL_CUES.completeAt) {
    phase = 'complete';
  } else if (s >= SCROLL_CUES.photo2Start) {
    phase = 'photo2';
  } else if (s >= SCROLL_CUES.dividerStart) {
    phase = 'divider';
  } else if (s >= SCROLL_CUES.letterBoxStart) {
    phase = 'letter';
  } else if (s >= SCROLL_CUES.stageShiftStart) {
    phase = 'transition';
  }

  return {
    scrollProgress: s,
    phase,
    photo1RevealProgress,
    photo1Zoom,
    photo1ParallaxY,
    photo1DesktopOpacity,
    photo1MobileOpacity,
    stageShiftProgress,
    darkeningVeil,
    goldenFlowIntensity,
    letterBoxProgress,
    letterBoxBlurPx,
    letterBoxTranslateY,
    letterBorderDraw,
    letterMobileExitProgress,
    sentenceProgress,
    wordProgresses,
    dividerProgress,
    photo2Progress,
    photo2RevealMask,
    photo2BlurPx,
    photo2ZoomScale,
    photo2LightSweep,
    photo2ParticleShimmer,
    isComplete: s >= SCROLL_CUES.completeAt,
  };
}

export const CHAPTER_SCROLL_TARGETS = {
  photo1: 0,
  sentence: 0.57,
  photo2: 1.0,
} as const;

export function parseInitialScrollFromSearch(search: string): number {
  if (!search) return 0;
  const params = new URLSearchParams(search);
  const rawProgress = params.get('p') ?? params.get('progress');
  if (rawProgress !== null) {
    const parsed = Number(rawProgress);
    if (Number.isFinite(parsed)) {
      return clamp01(parsed);
    }
  }

  const phase = params.get('phase');
  if (phase === 'complete') return 1;
  if (phase === 'photo2') return 0.76;
  if (phase === 'divider') return 0.58;
  if (phase === 'sentence' || phase === 'letter') return 0.48;
  if (phase === 'transition') return 0.22;
  return 0;
}
