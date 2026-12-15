import { Pause, Play, RotateCcw } from 'lucide-react';
import { CHAPTER_SCROLL_TARGETS, SCROLL_CUES } from '../utils/storyTimeline';

interface StoryControlsProps {
  scrollProgress: number;
  isAutoPlaying: boolean;
  isComplete: boolean;
  inFlow?: boolean;
  onTogglePlay: () => void;
  onReplay: () => void;
  onSeekScroll: (targetProgress: number) => void;
}

export function StoryControls({
  scrollProgress,
  isAutoPlaying,
  isComplete,
  inFlow = false,
  onTogglePlay,
  onReplay,
  onSeekScroll,
}: StoryControlsProps) {
  const seg1 = Math.min(1, Math.max(0, scrollProgress / SCROLL_CUES.letterBoxStart));
  const seg2 = Math.min(
    1,
    Math.max(
      0,
      (scrollProgress - SCROLL_CUES.letterBoxStart) /
        (SCROLL_CUES.photo2Start - SCROLL_CUES.letterBoxStart),
    ),
  );
  const seg3 = Math.min(
    1,
    Math.max(
      0,
      (scrollProgress - SCROLL_CUES.photo2Start) /
        (1 - SCROLL_CUES.photo2Start),
    ),
  );

  const segments = [
    { label: 'First photograph', fill: seg1, target: CHAPTER_SCROLL_TARGETS.photo1 },
    { label: 'Transition sentence', fill: seg2, target: CHAPTER_SCROLL_TARGETS.sentence },
    { label: 'Second photograph', fill: seg3, target: CHAPTER_SCROLL_TARGETS.photo2 },
  ];

  const positionClasses = inFlow
    ? 'relative z-30 mt-10'
    : 'fixed bottom-5 left-1/2 z-30 -translate-x-1/2';

  return (
    <nav
      aria-label="Story playback controls"
      className={`${positionClasses} flex items-center gap-3 rounded-full bg-[#120F0C]/78 px-3.5 py-1 backdrop-blur-md transition-opacity duration-500 ${
        isComplete
          ? 'opacity-82 hover:opacity-100 focus-within:opacity-100'
          : 'opacity-58 hover:opacity-100 focus-within:opacity-100'
      }`}
      style={{
        boxShadow: '0 8px 28px rgba(0,0,0,0.48), 0 0 0 1px rgba(216,183,132,0.16)',
      }}
    >
      <button
        type="button"
        onClick={onTogglePlay}
        aria-label={isAutoPlaying ? 'Pause story' : 'Play story'}
        className="flex h-10 w-10 items-center justify-center rounded-full text-[#E8D8BE] transition-colors duration-200 hover:bg-[#D8B784]/12 hover:text-[#FFF8EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D8B784]"
      >
        {isAutoPlaying ? (
          <Pause className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
        ) : (
          <Play className="h-3.5 w-3.5 translate-x-[0.5px] stroke-[1.75]" aria-hidden="true" />
        )}
      </button>

      {/* Hairline three-act scroll progress bar — zero text labels */}
      <div className="flex items-center gap-2">
        {segments.map((segment) => (
          <button
            key={segment.label}
            type="button"
            onClick={() => onSeekScroll(segment.target)}
            aria-label={segment.label}
            className="group flex h-10 w-10 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D8B784] sm:w-14"
          >
            <span className="relative block h-[2px] w-full overflow-hidden rounded-full bg-[#D8B784]/22 transition-colors group-hover:bg-[#D8B784]/36">
              <span
                className="absolute inset-y-0 left-0 w-full origin-left bg-[#E6C999]"
                style={{ transform: `scaleX(${segment.fill.toFixed(4)})` }}
              />
            </span>
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onReplay}
        aria-label="Replay story"
        className="flex h-10 w-10 items-center justify-center rounded-full text-[#E8D8BE] transition-colors duration-200 hover:bg-[#D8B784]/12 hover:text-[#FFF8EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D8B784]"
      >
        <RotateCcw className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
      </button>
    </nav>
  );
}
