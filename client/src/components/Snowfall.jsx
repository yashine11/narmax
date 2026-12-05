import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { isTvBrowser, useTvMode } from '../lib/tvMode.js';

const SNOW2_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="#ffffff" viewBox="0 0 16 16"><path d="M8 16a.5.5 0 0 1-.5-.5v-1.293l-.646.647a.5.5 0 0 1-.707-.708L7.5 12.793v-1.086l-.646.647a.5.5 0 0 1-.707-.708L7.5 10.293V8.866l-1.236.713-.495 1.85a.5.5 0 1 1-.966-.26l.237-.882-.94.542-.496 1.85a.5.5 0 1 1-.966-.26l.237-.882-1.12.646a.5.5 0 0 1-.5-.866l1.12-.646-.884-.237a.5.5 0 1 1 .26-.966l1.848.495.94-.542-.882-.237a.5.5 0 1 1 .258-.966l1.85.495L7 8l-1.236-.713-1.849.495a.5.5 0 1 1-.258-.966l.883-.237-.94-.542-1.85.495a.5.5 0 0 1-.258-.966l.883-.237-1.12-.646a.5.5 0 1 1 .5-.866l1.12.646-.237-.883a.5.5 0 0 1 .966-.258l.495 1.849.94.542-.236-.883a.5.5 0 0 1 .966-.258l.495 1.849 1.236.713V5.707L6.147 4.354a.5.5 0 1 1 .707-.708l.646.647V3.207L6.147 1.854a.5.5 0 1 1 .707-.708l.646.647V.5a.5.5 0 0 1 1 0v1.293l.647-.647a.5.5 0 1 1 .707.708L8.5 3.207v1.086l.647-.647a.5.5 0 1 1 .707.708L8.5 5.707v1.427l1.236-.713.495-1.85a.5.5 0 1 1 .966.26l-.236.882.94-.542.495-1.85a.5.5 0 1 1 .966.26l-.236.882 1.12-.646a.5.5 0 0 1 .5.866l-1.12.646.883.237a.5.5 0 1 1-.26.966l-1.848-.495-.94.542.883.237a.5.5 0 1 1-.26.966l-1.848-.495L9 8l1.236.713 1.849-.495a.5.5 0 0 1 .259.966l-.883.237.94.542 1.849-.495a.5.5 0 0 1 .259.966l-.883.237 1.12.646a.5.5 0 0 1-.5.866l-1.12-.646.236.883a.5.5 0 1 1-.966.258l-.495-1.849-.94-.542.236.883a.5.5 0 0 1-.966.258L9.736 9.58 8.5 8.866v1.427l1.354 1.353a.5.5 0 0 1-.707.708l-.647-.647v1.086l1.354 1.353a.5.5 0 0 1-.707.708l-.647-.647V15.5a.5.5 0 0 1-.5.5"/></svg>';

function createFlake(width, height, randomY = true) {
  const depth = Math.random(); // 0 = far/small/slow, 1 = near/larger/faster
  const isCrystal = Math.random() < 0.28;
  const radius = 0.9 + depth * 2.4;
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -14 - Math.random() * 20,
    radius,
    isCrystal,
    size: 9 + depth * 9,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 1.1,
    speedY: 18 + depth * 38,
    driftAmp: 8 + depth * 18,
    driftFreq: 0.4 + Math.random() * 0.7,
    phase: Math.random() * Math.PI * 2,
    alpha: isCrystal ? 0.34 + depth * 0.44 : 0.22 + depth * 0.58,
    soft: !isCrystal && depth > 0.65,
  };
}

export default function Snowfall() {
  const canvasRef = useRef(null);
  const { pathname } = useLocation();

  const tvMode = useTvMode();
  const hiddenOnRoute =
    tvMode ||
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

    const tvMode = isTvBrowser();
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = tvMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    let flakes = [];
    let rafId = 0;
    let lastTime = performance.now();
    let lastDrawTime = 0;
    let elapsed = 0;
    let crystalSprite = null;

    const spriteImg = new Image();
    spriteImg.onload = () => {
      const offscreen = document.createElement('canvas');
      offscreen.width = 32;
      offscreen.height = 32;
      const offCtx = offscreen.getContext('2d');
      if (offCtx) {
        offCtx.drawImage(spriteImg, 0, 0, 32, 32);
        crystalSprite = offscreen;
      }
    };
    spriteImg.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SNOW2_SVG)}`;

    const getFlakeCount = (w) => {
      if (tvMode) return 18;
      if (w < 640) return 28;
      if (w < 1280) return 48;
      return 64;
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = tvMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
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

      if (tvMode && now - lastDrawTime < 48) {
        rafId = window.requestAnimationFrame(step);
        return;
      }
      lastDrawTime = now;

      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.speedY * dt;
        const swayX = Math.sin(elapsed * f.driftFreq + f.phase) * f.driftAmp * dt;
        f.x += swayX;
        if (f.isCrystal) {
          f.rotation += f.rotSpeed * dt;
        }

        if (f.y > height + 18) {
          flakes[i] = createFlake(width, height, false);
          continue;
        }
        if (f.x < -16) f.x = width + 14;
        else if (f.x > width + 16) f.x = -14;

        if (f.isCrystal && crystalSprite) {
          ctx.save();
          ctx.globalAlpha = f.alpha;
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rotation);
          ctx.drawImage(crystalSprite, -f.size / 2, -f.size / 2, f.size, f.size);
          ctx.restore();
          continue;
        }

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
