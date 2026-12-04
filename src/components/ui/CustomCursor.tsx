"use client";

import React, { useEffect, useRef } from "react";

/**
 * Zero-rerender desktop cursor follower.
 * Uses direct DOM transform inside requestAnimationFrame — 0 React state updates per frame.
 */
export function CustomCursor() {
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isFine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!isFine || reduced) return;

    const el = ringRef.current;
    if (!el) return;

    let mouseX = -100;
    let mouseY = -100;
    let curX = -100;
    let curY = -100;
    let rafId = 0;
    let active = false;

    const tick = () => {
      curX += (mouseX - curX) * 0.22;
      curY += (mouseY - curY) * 0.22;
      el.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;
      if (Math.abs(mouseX - curX) > 0.2 || Math.abs(mouseY - curY) > 0.2) {
        rafId = requestAnimationFrame(tick);
      } else {
        active = false;
      }
    };

    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      el.style.opacity = "1";
      if (!active) {
        active = true;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onLeave = () => {
      el.style.opacity = "0";
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <div
      ref={ringRef}
      aria-hidden="true"
      className="fixed top-0 left-0 pointer-events-none z-[90] opacity-0 transition-opacity duration-200 hidden lg:block"
      style={{ willChange: "transform" }}
    >
      <div className="-translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border border-obsidian/45" />
    </div>
  );
}
