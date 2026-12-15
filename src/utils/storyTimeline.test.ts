import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PHOTO_ONE_SRC,
  PHOTO_TWO_SRC,
  SCROLL_CUES,
  SENTENCE_WORDS,
  TRANSITION_SENTENCE,
  evaluateScrollStory,
  parseInitialScrollFromSearch,
  stepSmoothScroll,
} from './storyTimeline';

test('exact transition sentence and verified photo order remain unchanged', () => {
  assert.equal(
    TRANSITION_SENTENCE,
    "If I had to find my way through life all over again, I'd still find my way to you.",
  );
  assert.equal(SENTENCE_WORDS.join(' '), TRANSITION_SENTENCE);
  assert.equal(PHOTO_ONE_SRC, '/assets/aistudio/IMG-20261029-WA0012_66d491ca.jpg');
  assert.equal(PHOTO_TWO_SRC, '/assets/aistudio/IMG-20260430-WA0007_4cdc29fb.jpg');
});

test('act 1 scroll drives subtle zoom and upward parallax while keeping letter and photo 2 hidden', () => {
  const start = evaluateScrollStory(0, 1);
  assert.equal(start.phase, 'photo1');
  assert.equal(start.photo1Zoom, 1);
  assert.equal(start.photo1ParallaxY, 0);
  assert.equal(start.letterBoxProgress, 0);
  assert.equal(start.letterBorderDraw, 0);
  assert.equal(start.dividerProgress, 0);
  assert.equal(start.photo2Progress, 0);

  const midScroll = evaluateScrollStory(0.15, 1);
  assert.ok(midScroll.photo1Zoom > 1.015);
  assert.ok(midScroll.photo1ParallaxY < -10);
  assert.equal(midScroll.letterBoxProgress, 0);
  assert.equal(midScroll.photo2Progress, 0);
});

test('act 2 darkens background, flows golden particles, draws glass-letter border, and reveals words progressively', () => {
  const midLetter = evaluateScrollStory(0.41, 1);
  assert.equal(midLetter.phase, 'letter');
  assert.ok(midLetter.darkeningVeil > 0.7);
  assert.ok(midLetter.goldenFlowIntensity > 0.7);
  assert.equal(midLetter.letterBoxProgress, 1);
  assert.equal(midLetter.letterBoxBlurPx, 0);
  assert.ok(midLetter.letterBorderDraw > 0.5 && midLetter.letterBorderDraw < 1);
  assert.ok(midLetter.wordProgresses[0] === 1);
  assert.ok(midLetter.wordProgresses[midLetter.wordProgresses.length - 1] < 0.2);
  assert.equal(midLetter.photo2Progress, 0);
});

test('center-outward horizontal divider draws after sentence and precedes photo 2 climax', () => {
  const dividerBeat = evaluateScrollStory(0.56, 1);
  assert.equal(dividerBeat.phase, 'divider');
  assert.equal(dividerBeat.sentenceProgress, 1);
  assert.ok(dividerBeat.dividerProgress > 0.3 && dividerBeat.dividerProgress < 0.8);
  assert.equal(dividerBeat.photo2Progress, 0);
});

test('act 3 photo 2 reveals gradually across scroll and locks razor-sharp at finale', () => {
  const earlyReveal = evaluateScrollStory(SCROLL_CUES.photo2Start + 0.1, 1);
  assert.equal(earlyReveal.phase, 'photo2');
  assert.ok(earlyReveal.photo2Progress > 0.2 && earlyReveal.photo2Progress < 0.45);
  assert.ok(earlyReveal.photo2ParticleShimmer > 0.4);

  const lateReveal = evaluateScrollStory(0.84, 1);
  assert.ok(lateReveal.photo2LightSweep > 0.2 && lateReveal.photo2LightSweep < 0.85);

  const finale = evaluateScrollStory(1, 1);
  assert.equal(finale.phase, 'complete');
  assert.equal(finale.isComplete, true);
  assert.equal(finale.photo2BlurPx, 0);
  assert.equal(finale.photo2ZoomScale, 1);
  assert.equal(finale.photo2RevealMask, 1);
  assert.equal(finale.letterBorderDraw, 1);
  assert.equal(finale.dividerProgress, 1);
  assert.ok(finale.wordProgresses.every((w) => w === 1));
});

test('stepSmoothScroll damps fast jumps smoothly and snaps cleanly near target', () => {
  const afterOneFrame = stepSmoothScroll(0, 1, 0.016);
  // Velocity cap prevents jumping too far in a single frame on a fast flick
  assert.ok(afterOneFrame > 0.005 && afterOneFrame <= 0.01);

  const snapped = stepSmoothScroll(0.5, 0.5002, 0.016);
  assert.equal(snapped, 0.5002);
});

test('reduced motion resolves cleanly to sharp complete state', () => {
  const reduced = evaluateScrollStory(0, 0, true);
  assert.equal(reduced.phase, 'complete');
  assert.equal(reduced.photo1RevealProgress, 1);
  assert.equal(reduced.photo2BlurPx, 0);
  assert.equal(reduced.letterBoxBlurPx, 0);
  assert.equal(reduced.letterBorderDraw, 1);
  assert.equal(reduced.dividerProgress, 1);
});

test('URL search parser maps phase and numeric progress safely', () => {
  assert.equal(parseInitialScrollFromSearch(''), 0);
  assert.equal(parseInitialScrollFromSearch('?phase=complete'), 1);
  assert.equal(parseInitialScrollFromSearch('?phase=letter'), 0.48);
  assert.equal(parseInitialScrollFromSearch('?p=0.72'), 0.72);
  assert.equal(parseInitialScrollFromSearch('?p=9'), 1);
  assert.equal(parseInitialScrollFromSearch('?p=bad'), 0);
});
