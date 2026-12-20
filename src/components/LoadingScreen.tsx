import React, { useEffect, useState, useRef } from 'react';
import gsap from 'gsap';

const MAX_WAIT_MS = 2500;
const MIN_SHOW_MS = 200;

type LoadingScreenProps = {
  pending?: boolean;
  onComplete?: () => void;
};

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ pending = false, onComplete }) => {
  const [isRendered, setIsRendered] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pending) return;

    let fade: gsap.core.Tween | undefined;
    const hideLoadingScreen = () => {
      if (containerRef.current) {
        fade = gsap.to(containerRef.current, {
          opacity: 0,
          duration: 0.8,
          ease: "power2.inOut",
          onComplete: () => {
            setIsRendered(false);
            onComplete?.();
          }
        });
      }
    };

    // Hide once fonts and the above-the-fold images are ready, instead of waiting for
    // window "load" (which also waits on every lazy image, video and font file).
    // Never hold the loader longer than MAX_WAIT_MS.
    const criticalImages = Array.from(
      document.querySelectorAll<HTMLImageElement>('img:not([loading="lazy"])')
    ).filter((img) => !containerRef.current?.contains(img));
    const ready = Promise.all([
      document.fonts?.ready,
      ...criticalImages.map((img) => img.decode().catch(() => undefined)),
    ]);
    let timeoutId: ReturnType<typeof setTimeout>;
    const timeout = new Promise((resolve) => {
      timeoutId = setTimeout(resolve, MAX_WAIT_MS);
    });

    let cancelled = false;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    Promise.race([ready, timeout]).then(() => {
      if (!cancelled) hideTimer = setTimeout(hideLoadingScreen, MIN_SHOW_MS);
    });
    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      clearTimeout(hideTimer);
      fade?.kill();
    };
  }, [pending, onComplete]);

  if (!isRendered) return null;

  return (
    <div
      ref={containerRef}
      role="status"
      aria-label="Loading"
      className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-black"
    >
      <picture className="w-40 h-40 md:w-56 md:h-56 rounded-full overflow-hidden shadow-[0_0_40px_rgba(255,255,255,0.1)]">
        <source media="(prefers-reduced-motion: reduce)" srcSet="/loader-poster.webp" />
        <img
          src="/loader.webp"
          alt=""
          fetchPriority="high"
          draggable={false}
          className="w-full h-full object-cover"
        />
      </picture>
      <div aria-hidden="true" className="mt-6 flex gap-2">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1 w-1 rounded-full bg-primary motion-safe:animate-pulse"
            style={{ animationDelay: `${i * 160}ms`, animationDuration: '1s' }}
          />
        ))}
      </div>
    </div>
  );
};
