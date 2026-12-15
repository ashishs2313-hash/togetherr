import { useEffect, useRef } from 'react';
import { createSeededRandom } from '../utils/particleMosaic';

interface AmbientBackdropProps {
  stageShiftProgress: number;
  darkeningVeil: number;
  goldenFlowIntensity: number;
  photo2Progress: number;
  reducedMotion: boolean;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  twinkleSpeed: number;
  phase: number;
  kind: 'ambient' | 'flow';
}

export function AmbientBackdrop({
  stageShiftProgress,
  darkeningVeil,
  goldenFlowIntensity,
  photo2Progress,
  reducedMotion,
}: AmbientBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const flowIntensityRef = useRef<number>(goldenFlowIntensity);
  flowIntensityRef.current = goldenFlowIntensity;

  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const rand = createSeededRandom(2026);
    const ambientMotes: DustMote[] = Array.from({ length: 30 }, () => ({
      x: rand() * width,
      y: rand() * height,
      vx: (rand() - 0.5) * 0.16,
      vy: -(0.08 + rand() * 0.2),
      radius: 0.75 + rand() * 1.45,
      alpha: 0.12 + rand() * 0.22,
      twinkleSpeed: 0.5 + rand() * 0.9,
      phase: rand() * Math.PI * 2,
      kind: 'ambient',
    }));

    const flowMotes: DustMote[] = Array.from({ length: 24 }, () => ({
      x: rand() * width,
      y: height * (0.2 + rand() * 0.6),
      vx: 0.55 + rand() * 1.05,
      vy: (rand() - 0.5) * 0.24,
      radius: 0.9 + rand() * 1.6,
      alpha: 0.18 + rand() * 0.28,
      twinkleSpeed: 0.8 + rand() * 1.2,
      phase: rand() * Math.PI * 2,
      kind: 'flow',
    }));

    const allMotes = [...ambientMotes, ...flowMotes];
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const flow = flowIntensityRef.current;

      ctx.clearRect(0, 0, width, height);
      const t = now * 0.001;

      for (const m of allMotes) {
        if (m.kind === 'ambient') {
          m.x += (m.vx + flow * 0.28) * (dt * 60);
          m.y += m.vy * (dt * 60);
          if (m.y < -12) {
            m.y = height + 12;
            m.x = rand() * width;
          }
          if (m.x < -12) m.x = width + 12;
          if (m.x > width + 12) m.x = -12;

          const twinkle = 0.55 + 0.45 * Math.sin(t * m.twinkleSpeed + m.phase);
          ctx.beginPath();
          ctx.fillStyle = `rgba(232, 202, 152, ${(m.alpha * twinkle).toFixed(3)})`;
          ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Subtle golden particles flowing gracefully across the screen during transition
          const speedBoost = 0.35 + flow * 1.25;
          m.x += m.vx * speedBoost * (dt * 60);
          m.y += (m.vy + Math.sin(t * 0.9 + m.phase) * 0.18) * (dt * 60);
          if (m.x > width + 24) {
            m.x = -24;
            m.y = height * (0.18 + rand() * 0.64);
          }

          if (flow <= 0.02) continue;
          const twinkle = 0.5 + 0.5 * Math.sin(t * m.twinkleSpeed + m.phase);
          const a = m.alpha * twinkle * flow;
          if (a <= 0.01) continue;

          // Delicate trailing filament + luminous head
          const tailLen = 10 + m.vx * 12 * flow;
          const grad = ctx.createLinearGradient(m.x - tailLen, m.y, m.x, m.y);
          grad.addColorStop(0, 'rgba(232, 198, 142, 0)');
          grad.addColorStop(1, `rgba(244, 218, 170, ${a.toFixed(3)})`);

          ctx.strokeStyle = grad;
          ctx.lineWidth = Math.max(0.8, m.radius * 0.72);
          ctx.beginPath();
          ctx.moveTo(m.x - tailLen, m.y);
          ctx.lineTo(m.x, m.y);
          ctx.stroke();

          ctx.beginPath();
          ctx.fillStyle = `rgba(255, 240, 210, ${(a * 1.15).toFixed(3)})`;
          ctx.arc(m.x, m.y, m.radius * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      animId = window.requestAnimationFrame(draw);
    };

    animId = window.requestAnimationFrame(draw);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  const leftLightX = 50 - stageShiftProgress * 28;
  const rightGlowOpacity = Math.min(1, photo2Progress * 1.15) * 0.9;

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden bg-[#090807]"
      aria-hidden="true"
    >
      {/* Deep warm obsidian base vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 80% at 50% 45%, #16120E 0%, #0B0908 55%, #050404 100%)',
        }}
      />

      {/* Primary warm candlelight aura following Photo 1 */}
      <div
        className="absolute inset-0"
        style={{
          opacity: 1 - darkeningVeil * 0.35,
          background: `radial-gradient(circle 540px at ${leftLightX}% 48%, rgba(214, 170, 108, 0.12) 0%, rgba(168, 122, 68, 0.04) 42%, transparent 74%)`,
        }}
      />

      {/* Soft warm pool behind the floating glass-letter during transition */}
      <div
        className="absolute inset-0"
        style={{
          opacity: goldenFlowIntensity * 0.8,
          background:
            'radial-gradient(circle 420px at 50% 50%, rgba(220, 182, 124, 0.095) 0%, rgba(162, 118, 66, 0.03) 48%, transparent 75%)',
        }}
      />

      {/* Secondary warm candlelight aura blooming for Photo 2 climax */}
      <div
        className="absolute inset-0"
        style={{
          opacity: rightGlowOpacity,
          background:
            'radial-gradient(circle 540px at 78% 50%, rgba(224, 182, 122, 0.13) 0%, rgba(168, 126, 74, 0.045) 44%, transparent 76%)',
        }}
      />

      {/* Gradual theatrical darkening veil during the transition & glass-letter beat */}
      <div
        data-testid="darkening-veil"
        className="absolute inset-0"
        style={{
          opacity: darkeningVeil * 0.72,
          background:
            'radial-gradient(ellipse 56% 52% at 50% 50%, rgba(5, 4, 3, 0.14) 0%, rgba(4, 3, 3, 0.68) 64%, rgba(2, 2, 2, 0.92) 100%)',
        }}
      />

      {/* Floating ambient & cross-screen flowing golden particles */}
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-85"
        />
      )}

      {/* Subtle cinema film grain */}
      <div className="film-grain absolute inset-0" />
    </div>
  );
}
