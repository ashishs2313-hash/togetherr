import { useEffect, useId, useRef, useState } from 'react';
import { SENTENCE_WORDS } from '../utils/storyTimeline';

interface TransitionSentenceProps {
  letterBoxProgress: number;
  letterBoxBlurPx: number;
  letterBoxTranslateY: number;
  letterBorderDraw: number;
  sentenceProgress: number;
  wordProgresses: number[];
  dividerProgress: number;
  reducedMotion: boolean;
}

export function TransitionSentence({
  letterBoxProgress,
  letterBoxBlurPx,
  letterBoxTranslateY,
  letterBorderDraw,
  sentenceProgress,
  wordProgresses,
  dividerProgress,
  reducedMotion,
}: TransitionSentenceProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState({ width: 340, height: 220 });
  const gradientId = useId();

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoxSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const commaIndex = SENTENCE_WORDS.findIndex((word) => word.endsWith(','));
  const showGlint = dividerProgress >= 0.96 && !reducedMotion;
  const shouldFloat = !reducedMotion && letterBoxProgress >= 0.92;

  const radius = 18;
  const rectW = Math.max(40, boxSize.width - 1.5);
  const rectH = Math.max(40, boxSize.height - 1.5);
  const perimeter =
    2 * (rectW + rectH - 4 * radius) + 2 * Math.PI * radius;
  const effectiveBorder = reducedMotion ? 1 : letterBorderDraw;
  const dashOffset = perimeter * (1 - effectiveBorder);

  const cornerOpacity = reducedMotion ? 0.55 : Math.max(0, (effectiveBorder - 0.35) / 0.65) * 0.58;
  const outerOpacity = reducedMotion ? 1 : letterBoxProgress;

  return (
    <div
      data-testid="transition-bridge"
      data-border-draw={effectiveBorder.toFixed(2)}
      className="relative flex w-full max-w-[356px] flex-col items-center justify-center sm:max-w-[400px] lg:max-w-[410px]"
      style={{
        opacity: outerOpacity,
        transform: reducedMotion
          ? undefined
          : `translate3d(0, ${letterBoxTranslateY.toFixed(2)}px, 0)`,
        filter:
          !reducedMotion && letterBoxBlurPx > 0.15
            ? `blur(${letterBoxBlurPx.toFixed(2)}px)`
            : undefined,
      }}
    >
      {/* Floating cinematic glass-letter container */}
      <div
        ref={cardRef}
        data-testid="glass-letter-box"
        className={`relative w-full rounded-[18px] bg-[#13100D]/74 px-7 py-8 backdrop-blur-xl sm:px-9 sm:py-10 lg:px-8 lg:py-9 xl:px-10 xl:py-10 ${
          shouldFloat ? 'letter-float' : ''
        }`}
        style={{
          boxShadow:
            '0 32px 80px -22px rgba(0, 0, 0, 0.92), 0 0 48px -14px rgba(216, 183, 132, 0.12), inset 0 1px 0 rgba(246, 232, 204, 0.14), inset 0 0 38px rgba(216, 183, 132, 0.06)',
        }}
      >
        {/* Warm internal candlelight wash inside the glass letter */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[18px]"
          style={{
            background:
              'radial-gradient(ellipse 88% 68% at 50% 16%, rgba(226, 192, 138, 0.1) 0%, rgba(24, 19, 14, 0.08) 54%, transparent 100%)',
          }}
        />

        {/* Animated champagne-gold SVG perimeter border that draws itself on scroll */}
        <svg
          aria-hidden="true"
          width={boxSize.width}
          height={boxSize.height}
          viewBox={`0 0 ${boxSize.width} ${boxSize.height}`}
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#B89159" stopOpacity="0.45" />
              <stop offset="32%" stopColor="#F2DCB8" stopOpacity="0.82" />
              <stop offset="68%" stopColor="#C8A068" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#EBD2A4" stopOpacity="0.72" />
            </linearGradient>
          </defs>
          <rect
            x="0.75"
            y="0.75"
            width={rectW}
            height={rectH}
            rx={radius}
            ry={radius}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth="1"
            strokeDasharray={perimeter}
            strokeDashoffset={dashOffset}
          />
        </svg>

        {/* Delicate gold editorial corner filigree & top crest ornament */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[10px] transition-opacity duration-500"
          style={{ opacity: cornerOpacity }}
        >
          <span className="absolute left-0 top-0 h-2.5 w-2.5 border-l border-t border-[#DFC08E]/75" />
          <span className="absolute right-0 top-0 h-2.5 w-2.5 border-r border-t border-[#DFC08E]/75" />
          <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l border-[#DFC08E]/75" />
          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r border-[#DFC08E]/75" />
          <span className="absolute left-1/2 top-0 h-[4px] w-[4px] -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#E6C999]/80 shadow-[0_0_8px_rgba(230,201,153,0.6)]" />
        </div>

        {/* The single allowed emotional transition sentence — verbatim */}
        <p
          data-testid="transition-sentence"
          className="relative z-10 mx-auto max-w-[21ch] text-center font-serif text-[1.48rem] font-light leading-[1.52] tracking-[0.015em] text-[#F6F0E6] [text-wrap:balance] sm:max-w-[23ch] sm:text-[1.72rem] lg:text-[1.68rem] xl:text-[1.88rem]"
          style={{
            opacity: sentenceProgress > 0 || reducedMotion ? 1 : 0,
          }}
        >
          {SENTENCE_WORDS.map((word, index) => {
            const wp = reducedMotion ? 1 : (wordProgresses[index] ?? 0);
            const isSecondClause = commaIndex >= 0 && index > commaIndex;
            const isFinalWord = index === SENTENCE_WORDS.length - 1;
            const blurPx = reducedMotion ? 0 : (1 - wp) * 5;
            const translateY = reducedMotion ? 0 : (1 - wp) * 9;

            return (
              <span
                key={`${word}-${index}`}
                className={
                  isFinalWord
                    ? 'inline-block italic text-[#F3DFBE]'
                    : isSecondClause
                      ? 'inline-block italic text-[#EFE0C7]'
                      : 'inline-block text-[#F6F0E6]'
                }
                style={{
                  opacity: wp,
                  transform:
                    !reducedMotion && translateY > 0.05
                      ? `translate3d(0, ${translateY.toFixed(2)}px, 0)`
                      : undefined,
                  filter:
                    !reducedMotion && blurPx > 0.15
                      ? `blur(${blurPx.toFixed(2)}px)`
                      : undefined,
                }}
              >
                {word}
                {index < SENTENCE_WORDS.length - 1 ? '\u00A0' : ''}
              </span>
            );
          })}
        </p>

        {/* Thin, delicate golden horizontal divider drawing itself from the centre outward */}
        <div
          role="separator"
          aria-orientation="horizontal"
          data-testid="horizontal-divider"
          data-divider-progress={(reducedMotion ? 1 : dividerProgress).toFixed(2)}
          className="relative z-10 mx-auto mt-7 flex w-full max-w-[210px] items-center justify-center sm:mt-8 sm:max-w-[250px] lg:max-w-[280px]"
          style={{
            opacity: dividerProgress > 0.01 || reducedMotion ? 1 : 0,
          }}
        >
          <div
            className="relative h-px w-full origin-center overflow-hidden"
            style={{
              transform: `scaleX(${(reducedMotion ? 1 : dividerProgress).toFixed(4)})`,
              background:
                'linear-gradient(90deg, rgba(216,183,132,0.06) 0%, rgba(216,183,132,0.78) 32%, rgba(248,236,214,0.92) 50%, rgba(216,183,132,0.78) 68%, rgba(216,183,132,0.06) 100%)',
            }}
          >
            {showGlint && (
              <div
                aria-hidden="true"
                className="divider-glint absolute inset-y-0 left-0 w-1/3"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255,248,236,0.95) 50%, transparent 100%)',
                }}
              />
            )}
          </div>

          {/* Center champagne diamond anchor from which the divider unfolds */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-[4.5px] w-[4.5px] -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#EBD0A2] shadow-[0_0_10px_rgba(235,208,162,0.75)]"
            style={{
              opacity: reducedMotion ? 0.9 : Math.min(0.92, dividerProgress * 2.2),
              transform: `translate(-50%, -50%) rotate(45deg) scale(${(reducedMotion ? 1 : 0.4 + Math.min(1, dividerProgress * 1.4) * 0.6).toFixed(3)})`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
