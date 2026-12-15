import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { CinematicPortrait } from './components/CinematicPortrait';
import { StoryControls } from './components/StoryControls';
import { TransitionSentence } from './components/TransitionSentence';
import {
  AUTO_SCROLL_DURATION_SECONDS,
  OPENING_REVEAL_SECONDS,
  PHOTO_ONE_SRC,
  PHOTO_TWO_SRC,
  clamp01,
  evaluateScrollStory,
  parseInitialScrollFromSearch,
  stepSmoothScroll,
} from './utils/storyTimeline';

export default function App() {
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const initialScroll =
    typeof window !== 'undefined' ? parseInitialScrollFromSearch(window.location.search) : 0;

  const [displayScroll, setDisplayScroll] = useState<number>(initialScroll);
  const [openingProgress, setOpeningProgress] = useState<number>(
    initialScroll > 0.01 || reducedMotion ? 1 : 0,
  );
  const [photo1Ready, setPhoto1Ready] = useState<boolean>(initialScroll > 0.01);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth >= 1024;
  });
  const [photo1CenterOffset, setPhoto1CenterOffset] = useState<number>(0);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const photo1SlotRef = useRef<HTMLDivElement | null>(null);

  const targetScrollRef = useRef<number>(initialScroll);
  const smoothScrollRef = useRef<number>(initialScroll);
  const autoPlayingRef = useRef<boolean>(false);
  const ensureScrubLoopRef = useRef<() => void>(() => {});
  const replayTimerRef = useRef<number | null>(null);

  const getMaxScrollable = useCallback(() => {
    const track = trackRef.current;
    if (!track) return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return Math.max(1, track.offsetHeight - window.innerHeight);
  }, []);

  // Measure desktop breakpoint and Photo 1's center-to-left horizontal glide distance
  useEffect(() => {
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mqMotion.addEventListener('change', onMotionChange);

    const updateLayout = () => {
      const desktopNow = window.innerWidth >= 1024;
      setIsDesktop(desktopNow);

      if (desktopNow && stageRef.current && photo1SlotRef.current) {
        const stageRect = stageRef.current.getBoundingClientRect();
        const slotRect = photo1SlotRef.current.getBoundingClientRect();
        const stageCenter = stageRect.left + stageRect.width / 2;
        const slotCenter = slotRect.left + slotRect.width / 2;
        setPhoto1CenterOffset(stageCenter - slotCenter);
      } else {
        setPhoto1CenterOffset(0);
      }
    };

    updateLayout();
    const ro = new ResizeObserver(updateLayout);
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener('resize', updateLayout);

    return () => {
      mqMotion.removeEventListener('change', onMotionChange);
      window.removeEventListener('resize', updateLayout);
      ro.disconnect();
    };
  }, []);

  // Honor initial URL scroll target once track dimensions are ready without fighting browser restoration
  useEffect(() => {
    if (reducedMotion) return;
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    const id = window.requestAnimationFrame(() => {
      const maxScroll = getMaxScrollable();
      window.scrollTo({ top: initialScroll * maxScroll, behavior: 'auto' });
      targetScrollRef.current = initialScroll;
      smoothScrollRef.current = initialScroll;
      setDisplayScroll(initialScroll);
    });
    return () => window.cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion]);

  // Initial Photo 1 luminous particle arrival at scroll = 0 (latches monotonically so scrolling never glitches it backward)
  useEffect(() => {
    if (reducedMotion || !photo1Ready || openingProgress >= 1) return;

    let animId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      let done = false;
      setOpeningProgress((prev) => {
        const next = Math.min(1, prev + dt / OPENING_REVEAL_SECONDS);
        if (next >= 1) done = true;
        return next;
      });

      if (!done) {
        animId = window.requestAnimationFrame(tick);
      }
    };

    animId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(animId);
  }, [photo1Ready, reducedMotion, openingProgress >= 1]);

  // Coordinated scroll listener + silky frame-rate-independent damped scrub loop
  useEffect(() => {
    if (reducedMotion) return;

    let scrubRafId = 0;
    let isScrubLoopRunning = false;
    let lastNow = performance.now();

    const runScrubFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const target = targetScrollRef.current;
      const current = smoothScrollRef.current;
      const next = stepSmoothScroll(current, target, dt);

      smoothScrollRef.current = next;
      setDisplayScroll(next);

      if (next === target && !autoPlayingRef.current) {
        isScrubLoopRunning = false;
        return;
      }

      scrubRafId = window.requestAnimationFrame(runScrubFrame);
    };

    const ensureScrubLoop = () => {
      if (!isScrubLoopRunning) {
        isScrubLoopRunning = true;
        lastNow = performance.now();
        scrubRafId = window.requestAnimationFrame(runScrubFrame);
      }
    };
    ensureScrubLoopRef.current = ensureScrubLoop;

    const handleScroll = () => {
      // Never let rounded integer window.scrollY overwrite fractional auto-play progress
      if (autoPlayingRef.current) return;
      const maxScroll = getMaxScrollable();
      const nextTarget = clamp01(window.scrollY / maxScroll);
      targetScrollRef.current = nextTarget;
      // Latch Photo 1's opening once the user begins scrolling
      if (nextTarget > 0.03) {
        setOpeningProgress((prev) => (prev < 1 ? 1 : prev));
      }
      ensureScrubLoop();
    };

    const cancelAutoPlayOnUserInput = () => {
      if (replayTimerRef.current !== null) {
        window.clearTimeout(replayTimerRef.current);
        replayTimerRef.current = null;
      }
      if (autoPlayingRef.current) {
        autoPlayingRef.current = false;
        setIsAutoPlaying(false);
        const maxScroll = getMaxScrollable();
        targetScrollRef.current = clamp01(window.scrollY / maxScroll);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('wheel', cancelAutoPlayOnUserInput, { passive: true });
    window.addEventListener('touchstart', cancelAutoPlayOnUserInput, { passive: true });
    window.addEventListener('keydown', cancelAutoPlayOnUserInput, { passive: true });

    return () => {
      window.cancelAnimationFrame(scrubRafId);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('wheel', cancelAutoPlayOnUserInput);
      window.removeEventListener('touchstart', cancelAutoPlayOnUserInput);
      window.removeEventListener('keydown', cancelAutoPlayOnUserInput);
    };
  }, [reducedMotion, getMaxScrollable]);

  // Smooth hands-free auto-scroll when the viewer clicks Play or Replay (no integer-scrollY jitter)
  useEffect(() => {
    autoPlayingRef.current = isAutoPlaying;
    if (reducedMotion || !isAutoPlaying) return;

    let animId = 0;
    let lastNow = performance.now();
    ensureScrubLoopRef.current();

    const step = (now: number) => {
      if (!autoPlayingRef.current) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      const maxScroll = getMaxScrollable();
      const nextProgress = clamp01(targetScrollRef.current + dt / AUTO_SCROLL_DURATION_SECONDS);
      targetScrollRef.current = nextProgress;
      window.scrollTo({ top: nextProgress * maxScroll, behavior: 'auto' });

      if (nextProgress >= 1) {
        autoPlayingRef.current = false;
        setIsAutoPlaying(false);
        return;
      }

      animId = window.requestAnimationFrame(step);
    };

    animId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(animId);
  }, [isAutoPlaying, reducedMotion, getMaxScrollable]);

  const scrollToProgress = useCallback(
    (targetProgress: number) => {
      const clamped = clamp01(targetProgress);
      const maxScroll = getMaxScrollable();
      targetScrollRef.current = clamped;
      window.scrollTo({ top: clamped * maxScroll, behavior: 'auto' });
      ensureScrubLoopRef.current();
    },
    [getMaxScrollable],
  );

  const handleTogglePlay = useCallback(() => {
    if (reducedMotion) return;
    if (replayTimerRef.current !== null) {
      window.clearTimeout(replayTimerRef.current);
      replayTimerRef.current = null;
    }
    if (displayScroll >= 0.96) {
      smoothScrollRef.current = 0;
      targetScrollRef.current = 0;
      setDisplayScroll(0);
      setOpeningProgress(1);
      window.scrollTo({ top: 0, behavior: 'auto' });
      setIsAutoPlaying(true);
      return;
    }
    setIsAutoPlaying((prev) => !prev);
  }, [displayScroll, reducedMotion]);

  const handleReplay = useCallback(() => {
    if (reducedMotion) return;
    if (replayTimerRef.current !== null) {
      window.clearTimeout(replayTimerRef.current);
      replayTimerRef.current = null;
    }
    autoPlayingRef.current = false;
    setIsAutoPlaying(false);
    smoothScrollRef.current = 0;
    targetScrollRef.current = 0;
    setDisplayScroll(0);
    setOpeningProgress(0);
    window.scrollTo({ top: 0, behavior: 'auto' });
    replayTimerRef.current = window.setTimeout(() => {
      replayTimerRef.current = null;
      if (targetScrollRef.current < 0.02) {
        setIsAutoPlaying(true);
      }
    }, Math.round(OPENING_REVEAL_SECONDS * 1000) + 350);
  }, [reducedMotion]);

  const handleSeekScroll = useCallback(
    (targetProgress: number) => {
      if (replayTimerRef.current !== null) {
        window.clearTimeout(replayTimerRef.current);
        replayTimerRef.current = null;
      }
      autoPlayingRef.current = false;
      setIsAutoPlaying(false);
      if (targetProgress > 0.02) {
        setOpeningProgress(1);
      }
      scrollToProgress(targetProgress);
    },
    [scrollToProgress],
  );

  const story = evaluateScrollStory(displayScroll, openingProgress, reducedMotion);

  // Reduced-motion calm static presentation
  if (reducedMotion) {
    return (
      <main
        data-story-phase="complete"
        data-scroll-progress="1.00"
        className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-x-clip px-6 py-12 lg:px-10"
      >
        <AmbientBackdrop
          stageShiftProgress={1}
          darkeningVeil={0}
          goldenFlowIntensity={0}
          photo2Progress={1}
          reducedMotion
        />
        <div className="relative z-10 mx-auto flex w-full max-w-[1320px] flex-col items-center gap-10 lg:grid lg:grid-cols-[minmax(0,375px)_minmax(0,1fr)_minmax(0,375px)] lg:items-center lg:gap-10 xl:grid-cols-[minmax(0,400px)_minmax(0,1fr)_minmax(0,400px)] xl:gap-12">
          <section aria-label="First photograph" className="w-full max-w-[320px] lg:max-w-none">
            <CinematicPortrait
              src={PHOTO_ONE_SRC}
              alt="Amma standing alone, smiling warmly in soft sunlight"
              mode="opening"
              progress={1}
              reducedMotion
              seed={101}
              testId="photo-1"
              priority
            />
          </section>
          <section aria-label="Transition message" className="flex w-full justify-center">
            <TransitionSentence
              letterBoxProgress={1}
              letterBoxBlurPx={0}
              letterBoxTranslateY={0}
              letterBorderDraw={1}
              sentenceProgress={1}
              wordProgresses={story.wordProgresses}
              dividerProgress={1}
              reducedMotion
            />
          </section>
          <section aria-label="Second photograph" className="w-full max-w-[320px] lg:max-w-none">
            <CinematicPortrait
              src={PHOTO_TWO_SRC}
              alt="Amma and her son smiling side by side together"
              mode="climax"
              progress={1}
              reducedMotion
              seed={202}
              testId="photo-2"
            />
          </section>
        </div>
        <StoryControls
          scrollProgress={1}
          isAutoPlaying={false}
          isComplete
          inFlow
          onTogglePlay={handleTogglePlay}
          onReplay={handleReplay}
          onSeekScroll={handleSeekScroll}
        />
      </main>
    );
  }

  // Desktop solo-to-triptych glide + upward scroll parallax
  const desktopPhoto1ShiftX = (1 - story.stageShiftProgress) * photo1CenterOffset;
  const desktopPhoto1SoloScale = 1 + (1 - story.stageShiftProgress) * 0.11;

  // Mobile continuous cinema layering (zero overlap between acts!)
  const mobilePhoto1Y = story.photo1ParallaxY - (1 - story.photo1MobileOpacity) * 56;
  const mobileLetterOpacity = story.letterBoxProgress * (1 - story.letterMobileExitProgress);
  const mobileLetterExitY = -story.letterMobileExitProgress * 68;

  const photo2Visible = story.photo2Progress > 0.005;
  const photo2DriftY = (1 - Math.min(1, story.photo2Progress * 1.45)) * 26;
  const showScrollCue =
    openingProgress >= 0.92 && displayScroll < 0.035 && !isAutoPlaying;

  return (
    <div
      ref={trackRef}
      data-testid="scroll-track"
      className="relative w-full"
      style={{ height: '780vh' }}
    >
      <AmbientBackdrop
        stageShiftProgress={story.stageShiftProgress}
        darkeningVeil={story.darkeningVeil}
        goldenFlowIntensity={story.goldenFlowIntensity}
        photo2Progress={story.photo2Progress}
        reducedMotion={false}
      />

      <main
        data-story-phase={story.phase}
        data-scroll-progress={story.scrollProgress.toFixed(2)}
        className="fixed inset-0 flex h-dvh w-full flex-col items-center justify-center overflow-hidden px-5 pb-20 pt-8 lg:px-10 lg:pb-20 lg:pt-10"
      >
        {isDesktop ? (
          /* DESKTOP: Continuous widescreen 3-part cinema stage */
          <div
            ref={stageRef}
            className="relative z-10 mx-auto grid w-full max-w-[1320px] grid-cols-[minmax(0,370px)_minmax(0,1fr)_minmax(0,370px)] items-center gap-9 xl:grid-cols-[minmax(0,395px)_minmax(0,1fr)_minmax(0,395px)] xl:gap-12"
          >
            {/* PHOTO 1 — Amma's solo photograph (zoom, depth, scroll-linked upward parallax) */}
            <section
              aria-label="First photograph"
              ref={photo1SlotRef}
              className="relative z-20 flex w-full justify-center"
            >
              <div
                className="w-full"
                style={{
                  opacity: story.photo1DesktopOpacity,
                  transform: `translate3d(${desktopPhoto1ShiftX.toFixed(2)}px, ${story.photo1ParallaxY.toFixed(2)}px, 0) scale(${desktopPhoto1SoloScale.toFixed(4)})`,
                }}
              >
                <CinematicPortrait
                  src={PHOTO_ONE_SRC}
                  alt="Amma standing alone, smiling warmly in soft sunlight"
                  mode="opening"
                  progress={story.photo1RevealProgress}
                  scrollZoom={story.photo1Zoom}
                  reducedMotion={false}
                  seed={101}
                  testId="photo-1"
                  priority
                  onImageReady={() => setPhoto1Ready(true)}
                />
              </div>
            </section>

            {/* CENTER — Floating Glass-Letter container + Center-Outward Golden Horizontal Divider */}
            <section
              aria-label="Transition message"
              className="relative z-20 flex w-full flex-col items-center justify-center"
            >
              <TransitionSentence
                letterBoxProgress={story.letterBoxProgress}
                letterBoxBlurPx={story.letterBoxBlurPx}
                letterBoxTranslateY={story.letterBoxTranslateY}
                letterBorderDraw={story.letterBorderDraw}
                sentenceProgress={story.sentenceProgress}
                wordProgresses={story.wordProgresses}
                dividerProgress={story.dividerProgress}
                reducedMotion={false}
              />
            </section>

            {/* PHOTO 2 — Emotional Climax (masked, blurred -> warm golden light sweep -> sharp zoom-out) */}
            <section
              aria-label="Second photograph"
              aria-hidden={!photo2Visible}
              className="relative z-20 flex w-full justify-center"
            >
              <div
                className="w-full"
                style={{
                  opacity: photo2Visible ? 1 : 0,
                  transform: `translate3d(0, ${photo2DriftY.toFixed(2)}px, 0)`,
                  pointerEvents: photo2Visible ? 'auto' : 'none',
                }}
              >
                <CinematicPortrait
                  src={PHOTO_TWO_SRC}
                  alt="Amma and her son smiling side by side together"
                  mode="climax"
                  progress={story.photo2Progress}
                  revealMask={story.photo2RevealMask}
                  blurPx={story.photo2BlurPx}
                  zoomScale={story.photo2ZoomScale}
                  lightSweep={story.photo2LightSweep}
                  particleShimmer={story.photo2ParticleShimmer}
                  reducedMotion={false}
                  seed={202}
                  testId="photo-2"
                />
              </div>
            </section>
          </div>
        ) : (
          /* MOBILE: Continuous single-scene sticky cinema choreography (zero overlap) */
          <div className="relative z-10 flex h-full w-full items-center justify-center">
            {/* Act 1: Photo 1 centered, zooming & rising gracefully out as scroll advances */}
            <section
              aria-label="First photograph"
              aria-hidden={story.photo1MobileOpacity < 0.05}
              className="absolute inset-0 flex items-center justify-center px-4"
              style={{
                opacity: story.photo1MobileOpacity,
                transform: `translate3d(0, ${mobilePhoto1Y.toFixed(2)}px, 0)`,
                pointerEvents: story.photo1MobileOpacity > 0.2 ? 'auto' : 'none',
              }}
            >
              <div className="w-full max-w-[292px] sm:max-w-[332px]">
                <CinematicPortrait
                  src={PHOTO_ONE_SRC}
                  alt="Amma standing alone, smiling warmly in soft sunlight"
                  mode="opening"
                  progress={story.photo1RevealProgress}
                  scrollZoom={story.photo1Zoom}
                  reducedMotion={false}
                  seed={101}
                  testId="photo-1"
                  priority
                  onImageReady={() => setPhoto1Ready(true)}
                />
              </div>
            </section>

            {/* Act 2: Floating Glass-Letter centered during the emotional pause */}
            <section
              aria-label="Transition message"
              aria-hidden={mobileLetterOpacity < 0.05}
              className="absolute inset-0 flex items-center justify-center px-3"
              style={{
                opacity: mobileLetterOpacity,
                transform: `translate3d(0, ${mobileLetterExitY.toFixed(2)}px, 0)`,
                pointerEvents: mobileLetterOpacity > 0.2 ? 'auto' : 'none',
              }}
            >
              <TransitionSentence
                letterBoxProgress={story.letterBoxProgress}
                letterBoxBlurPx={story.letterBoxBlurPx}
                letterBoxTranslateY={story.letterBoxTranslateY}
                letterBorderDraw={story.letterBorderDraw}
                sentenceProgress={story.sentenceProgress}
                wordProgresses={story.wordProgresses}
                dividerProgress={story.dividerProgress}
                reducedMotion={false}
              />
            </section>

            {/* Act 3: Photo 2 Emotional Climax centered cleanly above controls */}
            <section
              aria-label="Second photograph"
              aria-hidden={!photo2Visible}
              className="absolute inset-0 flex items-center justify-center px-4"
              style={{
                opacity: photo2Visible ? 1 : 0,
                transform: `translate3d(0, ${photo2DriftY.toFixed(2)}px, 0)`,
                pointerEvents: photo2Visible ? 'auto' : 'none',
              }}
            >
              <div className="w-full max-w-[292px] sm:max-w-[332px]">
                <CinematicPortrait
                  src={PHOTO_TWO_SRC}
                  alt="Amma and her son smiling side by side together"
                  mode="climax"
                  progress={story.photo2Progress}
                  revealMask={story.photo2RevealMask}
                  blurPx={story.photo2BlurPx}
                  zoomScale={story.photo2ZoomScale}
                  lightSweep={story.photo2LightSweep}
                  particleShimmer={story.photo2ParticleShimmer}
                  reducedMotion={false}
                  seed={202}
                  testId="photo-2"
                />
              </div>
            </section>
          </div>
        )}

        {/* Whisper-subtle text-free scroll cue shown briefly at top before scrolling */}
        <button
          type="button"
          aria-label="Scroll down to continue"
          onClick={() => handleSeekScroll(0.46)}
          className={`fixed bottom-20 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1 text-[#DFC08E]/75 transition-opacity duration-700 hover:text-[#F6E2BE] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D8B784] ${
            showScrollCue ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <span className="block h-5 w-px bg-gradient-to-b from-transparent via-[#DFC08E]/60 to-[#DFC08E]" />
          <ChevronDown className="letter-float h-4 w-4 stroke-[1.5]" aria-hidden="true" />
        </button>

        <StoryControls
          scrollProgress={story.scrollProgress}
          isAutoPlaying={isAutoPlaying}
          isComplete={story.isComplete}
          onTogglePlay={handleTogglePlay}
          onReplay={handleReplay}
          onSeekScroll={handleSeekScroll}
        />
      </main>
    </div>
  );
}
