import { useEffect, useMemo, useRef, useState } from 'react';
import {
  type ParticleSample,
  buildParticlesFromPixels,
  computeParticleFrame,
  computePhotoCrossfade,
  createSeededRandom,
} from '../utils/particleMosaic';

interface CinematicPortraitProps {
  src: string;
  alt: string;
  mode: 'opening' | 'climax';
  progress: number;
  reducedMotion: boolean;
  seed: number;
  testId: string;
  priority?: boolean;
  onImageReady?: () => void;
  // Opening mode subtle scroll zoom
  scrollZoom?: number;
  // Climax mode (Photo 2) scroll-coordinated reveal parameters
  revealMask?: number;
  blurPx?: number;
  zoomScale?: number;
  lightSweep?: number;
  particleShimmer?: number;
}

interface FloatingSpeck {
  xPct: number;
  yPct: number;
  size: number;
  delay: number;
  opacity: number;
}

export function CinematicPortrait({
  src,
  alt,
  mode,
  progress,
  reducedMotion,
  seed,
  testId,
  priority = false,
  onImageReady,
  scrollZoom = 1,
  revealMask = 1,
  blurPx = 0,
  zoomScale = 1,
  lightSweep = 0,
  particleShimmer = 0,
}: CinematicPortraitProps) {
  const [aspectRatio, setAspectRatio] = useState<number>(3 / 4);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<ParticleSample[]>([]);
  const sampleSizeRef = useRef({ width: 300, height: 400 });
  const lastDrawnProgressRef = useRef<number>(-1);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);

  // Subtle floating golden motes around Photo 1 or shimmering across Photo 2's reveal
  const haloSpecks = useMemo<FloatingSpeck[]>(() => {
    const rand = createSeededRandom(seed + 77);
    return Array.from({ length: 14 }, () => ({
      xPct: -8 + rand() * 116,
      yPct: -6 + rand() * 112,
      size: 1.5 + rand() * 2.2,
      delay: rand() * 4,
      opacity: 0.25 + rand() * 0.45,
    }));
  }, [seed]);

  const sampleImageParticles = (img: HTMLImageElement) => {
    if (!img.naturalWidth || !img.naturalHeight) return;
    const natRatio = img.naturalWidth / img.naturalHeight;
    setAspectRatio(natRatio);

    const sampleWidth = 280;
    const sampleHeight = Math.max(160, Math.round(sampleWidth / natRatio));
    sampleSizeRef.current = { width: sampleWidth, height: sampleHeight };

    try {
      const offscreen = document.createElement('canvas');
      offscreen.width = sampleWidth;
      offscreen.height = sampleHeight;
      const offCtx = offscreen.getContext('2d', { willReadFrequently: true });
      if (!offCtx) return;

      offCtx.drawImage(img, 0, 0, sampleWidth, sampleHeight);
      const imageData = offCtx.getImageData(0, 0, sampleWidth, sampleHeight);
      particlesRef.current = buildParticlesFromPixels(
        imageData.data,
        sampleWidth,
        sampleHeight,
        5,
        seed,
      );
      lastDrawnProgressRef.current = -1;
    } catch {
      particlesRef.current = [];
    }
  };

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      sampleImageParticles(img);
      setImageLoaded(true);
      onImageReady?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  // Draw the luminous particle mosaic layer synced to progress for BOTH photographs
  useEffect(() => {
    if (reducedMotion || !imageLoaded || progress <= 0 || progress >= 0.999) {
      return;
    }

    if (Math.abs(progress - lastDrawnProgressRef.current) < 0.002) {
      return;
    }

    const canvas = canvasRef.current;
    const particles = particlesRef.current;
    if (!canvas || particles.length === 0) return;

    lastDrawnProgressRef.current = progress;

    const { width, height } = sampleSizeRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const targetW = Math.floor(width * dpr);
    const targetH = Math.floor(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const state = computeParticleFrame(p, progress);
      if (state.alpha <= 0.015) continue;

      const edgeX = Math.min(state.x, width - state.x) / (width * 0.14);
      const edgeY = Math.min(state.y, height - state.y) / (height * 0.12);
      const edgeFeather = Math.min(1, Math.max(0.18, Math.min(edgeX, edgeY)));
      const finalAlpha =
        state.alpha *
        (edgeFeather + (1 - edgeFeather) * Math.max(0, (progress - 0.55) / 0.35));

      ctx.fillStyle = `rgba(${state.r},${state.g},${state.b},${Math.min(1, finalAlpha).toFixed(3)})`;
      const strokeW = state.radius * (1.8 - Math.min(0.6, progress * 0.55));
      const strokeH = Math.max(1.05, state.radius * 0.72);
      ctx.fillRect(
        state.x - strokeW * 0.5,
        state.y - strokeH * 0.5,
        strokeW,
        strokeH,
      );
    }
  }, [progress, imageLoaded, reducedMotion]);

  const crossfade = reducedMotion
    ? { canvasOpacity: 0, imageOpacity: progress > 0 ? 1 : 0, glowOpacity: 0.35 }
    : computePhotoCrossfade(progress);

  const isClimax = mode === 'climax';
  const effectiveOpacity = reducedMotion ? 1 : crossfade.imageOpacity;
  const frameReveal = reducedMotion ? 1 : crossfade.imageOpacity;

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || progress < 0.7) return;
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -ny * 4.2,
      ry: nx * 4.2,
      gx: (nx + 0.5) * 100,
      gy: (ny + 0.5) * 100,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  // Scale math: Photo 1 subtle zoom-in on scroll; Photo 2 gentle cinematic zoom-out as particles crystallize
  const climaxGentleZoom = 1 + (zoomScale - 1) * 0.5;
  const effectiveImgScale = reducedMotion
    ? 1
    : isClimax
      ? climaxGentleZoom
      : (1.03 - crossfade.imageOpacity * 0.03) * scrollZoom;

  // Very subtle softening only right as the photograph first emerges from particles, sharpening cleanly to 0px
  const effectiveBlur =
    reducedMotion || !isClimax
      ? 0
      : Math.max(0, (1 - Math.min(1, (progress - 0.62) / 0.3)) * Math.min(4, blurPx * 0.25));

  // Diagonal warm golden light sweep across Photo 2 as it crystallizes from particles
  const sweepTranslateX = -135 + lightSweep * 270;
  const sweepOpacity =
    !reducedMotion && isClimax && crossfade.imageOpacity > 0.15 && lightSweep > 0.01 && lightSweep < 0.99
      ? Math.sin(lightSweep * Math.PI) * 0.72 * crossfade.imageOpacity
      : 0;

  return (
    <div
      ref={frameRef}
      data-testid={testId}
      data-reveal-progress={progress.toFixed(2)}
      data-image-loaded={imageLoaded ? 'true' : 'false'}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full select-none"
      style={{
        aspectRatio: `${aspectRatio}`,
      }}
    >
      {/* Soft warm rim backlight behind the portrait */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[24px] blur-2xl transition-opacity duration-500"
        style={{
          opacity: crossfade.glowOpacity * 0.72,
          background:
            'radial-gradient(circle at 50% 42%, rgba(220, 182, 122, 0.25) 0%, rgba(168, 122, 68, 0.09) 52%, transparent 78%)',
        }}
      />

      {/* Subtle floating golden dust particles orbiting around the portrait */}
      {!reducedMotion && (progress > 0.45 || particleShimmer > 0.04) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 z-20 overflow-visible"
          style={{
            opacity: Math.max(Math.min(0.85, progress), particleShimmer * 0.9),
          }}
        >
          {haloSpecks.map((speck, i) => (
            <span
              key={i}
              className="letter-float absolute rounded-full bg-[#F2D9AA] shadow-[0_0_8px_rgba(242,217,170,0.75)]"
              style={{
                left: `${speck.xPct.toFixed(1)}%`,
                top: `${speck.yPct.toFixed(1)}%`,
                width: `${speck.size.toFixed(1)}px`,
                height: `${speck.size.toFixed(1)}px`,
                opacity: speck.opacity,
                animationDelay: `${speck.delay.toFixed(2)}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* Interactive subtle depth card preserving exact original photograph proportions */}
      <div
        className="relative h-full w-full overflow-hidden rounded-[8px] transition-transform duration-500 ease-out"
        style={{
          backgroundColor: frameReveal > 0.08 ? 'rgba(16, 13, 10, 0.86)' : 'transparent',
          transform:
            !reducedMotion && (tilt.rx !== 0 || tilt.ry !== 0)
              ? `perspective(1100px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`
              : undefined,
          boxShadow:
            frameReveal > 0.08
              ? `0 30px 76px -24px rgba(0, 0, 0, ${(0.92 * frameReveal).toFixed(2)}), 0 0 0 1px rgba(216, 183, 132, ${(0.24 * frameReveal).toFixed(2)})`
              : 'none',
        }}
      >
        {/* Original untouched photograph (never cropped or distorted) */}
        {!imageError ? (
          <img
            ref={imgRef}
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            loading={priority ? 'eager' : 'eager'}
            decoding="sync"
            onLoad={(e) => {
              sampleImageParticles(e.currentTarget);
              setImageLoaded(true);
              onImageReady?.();
            }}
            onError={() => setImageError(true)}
            className="h-full w-full object-contain"
            style={{
              opacity: imageLoaded ? effectiveOpacity : 0,
              transform:
                Math.abs(effectiveImgScale - 1) > 0.001
                  ? `scale(${effectiveImgScale.toFixed(4)})`
                  : undefined,
              filter:
                effectiveBlur > 0.15
                  ? `blur(${effectiveBlur.toFixed(2)}px)`
                  : undefined,
            }}
          />
        ) : (
          <div
            aria-label={alt}
            className="flex h-full w-full items-center justify-center bg-gradient-to-b from-[#1A1510] to-[#0E0B09]"
          />
        )}

        {/* Luminous particle mosaic canvas layer (dissolves seamlessly into the crisp original photograph) */}
        {!reducedMotion && crossfade.canvasOpacity > 0.005 && (
          <canvas
            ref={canvasRef}
            data-testid={`${testId}-particles`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
            style={{
              opacity: crossfade.canvasOpacity,
            }}
          />
        )}

        {/* Warm golden light sweep gliding smoothly across Photo 2 during climax reveal */}
        {sweepOpacity > 0.01 && (
          <div
            aria-hidden="true"
            data-testid="golden-light-sweep"
            className="pointer-events-none absolute -inset-y-10 -inset-x-[70%]"
            style={{
              opacity: sweepOpacity,
              transform: `translate3d(${(sweepTranslateX * 0.45).toFixed(1)}%, 0, 0)`,
              background:
                'linear-gradient(112deg, transparent 28%, rgba(236, 198, 134, 0.22) 44%, rgba(255, 246, 224, 0.48) 50%, rgba(226, 182, 114, 0.22) 56%, transparent 72%)',
              mixBlendMode: 'screen',
            }}
          />
        )}

        {/* Ultra-delicate warm sheen responding to pointer parallax */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            opacity: effectiveOpacity * 0.28,
            background: `radial-gradient(circle 280px at ${tilt.gx}% ${tilt.gy}%, rgba(255, 240, 214, 0.18) 0%, transparent 65%)`,
          }}
        />

        {/* Hairline inner vignette to sit naturally into the dark cinema stage */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[8px]"
          style={{
            opacity: frameReveal,
            boxShadow: 'inset 0 0 28px rgba(9, 8, 7, 0.34)',
          }}
        />
      </div>
    </div>
  );
}
