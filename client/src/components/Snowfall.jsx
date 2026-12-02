import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

function createFlake(width, height, randomY = true) {
  const depth = Math.random(); // 0 = far/small/slow, 1 = near/larger/faster
  const radius = 0.9 + depth * 2.4;
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -10 - Math.random() * 20,
    radius,
    speedY: 18 + depth * 38,
    driftAmp: 8 + depth * 18,
    driftFreq: 0.4 + Math.random() * 0.7,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.22 + depth * 0.58,
    soft: depth > 0.65,
  };
}

export default function Snowfall() {
  const canvasRef = useRef(null);
  const { pathname } = useLocation();

  const hiddenOnRoute =
    pathname.includes('/watch') ||
    pathname.startsWith('/manga/read');

  useEffect(() => {
    if (hiddenOnRoute) return undefined;
    if (typeof window === 'undefined') return undefined;

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (motionQuery?.matches) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let flakes = [];
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const getFlakeCount = (w) => {
      if (w < 640) return 28;
      if (w < 1280) return 48;
      return 64;
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const target = getFlakeCount(width);
      if (flakes.length < target) {
        while (flakes.length < target) {
          flakes.push(createFlake(width, height, true));
        }
      } else if (flakes.length > target) {
        flakes.length = target;
      }
    };

    resize();

    const step = (now) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.speedY * dt;
        const swayX = Math.sin(elapsed * f.driftFreq + f.phase) * f.driftAmp * dt;
        f.x += swayX;

        if (f.y > height + 12) {
          flakes[i] = createFlake(width, height, false);
          continue;
        }
        if (f.x < -12) f.x = width + 10;
        else if (f.x > width + 12) f.x = -10;

        if (f.soft) {
          ctx.fillStyle = `rgba(255, 255, 255, ${(f.alpha * 0.28).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius * 1.9, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    window.addEventListener('resize', resize, { passive: true });

    const onVisibility = () => {
      if (!document.hidden && !rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(step);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [hiddenOnRoute]);

  if (hiddenOnRoute) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
    />
  );
}
