"use client";

import { useEffect, useRef } from "react";

/**
 * Single fixed-overlay canvas applying the exact StarBorder pink shining effect
 * strictly INSIDE each hovered, focused, or clicked button's exact bounding box
 * and border radius.
 *
 * - Pure pink (#FF9FFC) only — no green, mint, purple, blue, or multicolor gradients.
 * - Strictly clipped with ctx.roundRect() so light/bloom/sparkle never extends outside.
 * - Skips .star-border buttons (which already own an internal canvas), disabled buttons,
 *   and destructive (red) buttons.
 * - Renders below dropdowns/popovers/modals (z-30) and never shifts layout or size.
 */

const LAP_SEC = 0.9;
const TAU = Math.PI * 2;
const PINK_RGB: [number, number, number] = [255, 159, 252]; // #FF9FFC (pink only)

const BUTTON_SELECTOR =
  'button, [role="button"], a[class*="px-"][class*="py-"]';

interface Segment {
  length: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  angle: number | null;
}

interface OutlineShape {
  r: number;
  segments: Segment[];
  total: number;
}

interface Pulse {
  origin: number;
  age: number;
}

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  seed: number;
}

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
const wrap = (v: number, total: number) => ((v % total) + total) % total;
const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
const rgba = (rgb: [number, number, number], alpha: number) =>
  `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${clamp(alpha, 0, 1).toFixed(3)})`;

function buildOutline(width: number, height: number, radius: number): OutlineShape {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  const arc = (Math.PI * r) / 2;
  const across = Math.max(0, width - 2 * r);
  const down = Math.max(0, height - 2 * r);
  const segments: Segment[] = [
    { length: across, x: r, y: 0, dx: 1, dy: 0, angle: null },
    { length: arc, x: width - r, y: r, dx: 0, dy: 0, angle: -Math.PI / 2 },
    { length: down, x: width, y: r, dx: 0, dy: 1, angle: null },
    { length: arc, x: width - r, y: height - r, dx: 0, dy: 0, angle: 0 },
    { length: across, x: width - r, y: height, dx: -1, dy: 0, angle: null },
    { length: arc, x: r, y: height - r, dx: 0, dy: 0, angle: Math.PI / 2 },
    { length: down, x: 0, y: height - r, dx: 0, dy: -1, angle: null },
    { length: arc, x: r, y: r, dx: 0, dy: 0, angle: Math.PI },
  ];
  return {
    r,
    segments,
    total: Math.max(
      1,
      segments.reduce((sum, s) => sum + s.length, 0)
    ),
  };
}

function pointAt(
  shape: OutlineShape,
  distance: number,
  out: { x: number; y: number; nx: number; ny: number }
) {
  let s = wrap(distance, shape.total);
  for (const seg of shape.segments) {
    if (seg.length > 0 && s <= seg.length) {
      if (seg.angle === null) {
        out.x = seg.x + seg.dx * s;
        out.y = seg.y + seg.dy * s;
        out.nx = seg.dy;
        out.ny = -seg.dx;
      } else {
        const angle = seg.angle + s / shape.r;
        out.nx = Math.cos(angle);
        out.ny = Math.sin(angle);
        out.x = seg.x + out.nx * shape.r;
        out.y = seg.y + out.ny * shape.r;
      }
      return out;
    }
    s -= seg.length;
  }
  return out;
}

function projectPoint(shape: OutlineShape, px: number, py: number): number {
  let best = Infinity;
  let found = 0;
  let offset = 0;
  for (const seg of shape.segments) {
    if (seg.length > 0) {
      let s = 0;
      let x = 0;
      let y = 0;
      if (seg.angle === null) {
        s = clamp((px - seg.x) * seg.dx + (py - seg.y) * seg.dy, 0, seg.length);
        x = seg.x + seg.dx * s;
        y = seg.y + seg.dy * s;
      } else {
        let angle = wrap(Math.atan2(py - seg.y, px - seg.x) - seg.angle, TAU);
        if (angle > Math.PI / 2) angle = angle > Math.PI * 1.25 ? 0 : Math.PI / 2;
        s = angle * shape.r;
        x = seg.x + Math.cos(seg.angle + angle) * shape.r;
        y = seg.y + Math.sin(seg.angle + angle) * shape.r;
      }
      const distSq = (px - x) ** 2 + (py - y) ** 2;
      if (distSq < best) {
        best = distSq;
        found = offset + s;
      }
    }
    offset += seg.length;
  }
  return found;
}

function isDestructiveButton(el: HTMLElement): boolean {
  const cls = typeof el.className === "string" ? el.className : "";
  return (
    /\bbg-red-/.test(cls) ||
    /\bborder-red-/.test(cls) ||
    /\btext-red-/.test(cls) ||
    el.dataset.variant === "danger"
  );
}

function isEligibleButton(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if (el.classList.contains("star-border") || el.closest(".star-border")) return false;
  if (el.classList.contains("no-pill")) return false;
  if (el.dataset.noStarBorder === "true" || el.closest('[data-no-star-border="true"]')) {
    return false;
  }
  if (el.getAttribute("role") === "tab") return false;
  if ((el as HTMLButtonElement).disabled) return false;
  if (el.getAttribute("aria-disabled") === "true") return false;
  if (isDestructiveButton(el)) return false;
  return true;
}

function findButtonTarget(raw: EventTarget | null): HTMLElement | null {
  if (!(raw instanceof Element)) return null;
  const el = raw.closest<HTMLElement>(BUTTON_SELECTOR);
  return isEligibleButton(el) ? el : null;
}

export function GlobalStarBorderEffect() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (reduce) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let vw = window.innerWidth;
    let vh = window.innerHeight;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      vw = window.innerWidth;
      vh = window.innerHeight;
      canvas.width = Math.max(1, Math.round(vw * dpr));
      canvas.height = Math.max(1, Math.round(vh * dpr));
    };
    resize();

    let activeEl: HTMLElement | null = null;
    let rect = { left: 0, top: 0, width: 0, height: 0 };
    let radius = 0;

    const point = { x: 0, y: 0, nx: 0, ny: -1 };
    const state = {
      phase: 0,
      velocity: 0,
      motion: 0,
      lap: -1,
      time: 0,
      reveal: 0,
      flash: 0,
      emit: 0,
      engaged: false,
    };
    const pulses: Pulse[] = [];
    const dust: Mote[] = [];
    let raf = 0;
    let last = performance.now();
    let alive = true;

    const stroke = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      width: number,
      style: string | CanvasGradient
    ) => {
      ctx.lineWidth = width;
      ctx.strokeStyle = style;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    const drawTrail = (
      shape: OutlineShape,
      head: number,
      length: number,
      sign: number,
      intensity: number,
      thickness: number
    ) => {
      if (length < 0.5 || intensity <= 0) return;
      const steps = clamp(Math.ceil(length / 3), 2, 64);
      pointAt(shape, head, point);
      let px = point.x;
      let py = point.y;
      for (let i = 1; i <= steps; i++) {
        pointAt(shape, head - sign * length * (i / steps), point);
        const u = 1 - (i - 0.5) / steps;
        const fade = u * u * intensity;
        ctx.lineCap = i === 1 ? "round" : "butt";
        stroke(px, py, point.x, point.y, thickness + 2.4, rgba(PINK_RGB, fade * 0.22));
        stroke(px, py, point.x, point.y, thickness, rgba(PINK_RGB, fade * 0.92));
        px = point.x;
        py = point.y;
      }
    };

    const drawHead = (x: number, y: number, intensity: number, twinkle: number, thickness: number) => {
      if (intensity <= 0) return;
      const reach = Math.min(20, Math.max(10, Math.min(rect.width, rect.height) * 0.35));
      const bloom = ctx.createRadialGradient(x, y, 0, x, y, reach);
      const strength = 0.28 * intensity;
      bloom.addColorStop(0, rgba(PINK_RGB, strength));
      bloom.addColorStop(0.4, rgba(PINK_RGB, strength * 0.35));
      bloom.addColorStop(1, rgba(PINK_RGB, 0));
      ctx.fillStyle = bloom;
      ctx.fillRect(x - reach, y - reach, reach * 2, reach * 2);

      const spike = (2.2 + thickness * 1.4) * twinkle;
      const hg = ctx.createLinearGradient(x - spike, y, x + spike, y);
      hg.addColorStop(0, rgba(PINK_RGB, 0));
      hg.addColorStop(0.5, rgba(PINK_RGB, intensity * 0.95));
      hg.addColorStop(1, rgba(PINK_RGB, 0));
      stroke(x - spike, y, x + spike, y, 1, hg);

      const vg = ctx.createLinearGradient(x, y - spike, x, y + spike);
      vg.addColorStop(0, rgba(PINK_RGB, 0));
      vg.addColorStop(0.5, rgba(PINK_RGB, intensity * 0.95));
      vg.addColorStop(1, rgba(PINK_RGB, 0));
      stroke(x, y - spike, x, y + spike, 1, vg);
    };

    const spawnDust = (x: number, y: number, nx: number, ny: number, speed: number) => {
      if (dust.length > 28) return;
      const push = 2 + Math.random() * 6;
      const drift = (Math.random() - 0.5) * 5;
      // Push motes inward (-nx, -ny) so sparkles stay inside the button
      dust.push({
        x: x - nx * (1 + Math.random() * 2),
        y: y - ny * (1 + Math.random() * 2),
        vx: -nx * push - ny * drift - speed * -ny * 0.02,
        vy: -ny * push + nx * drift - speed * nx * 0.02,
        age: 0,
        life: 0.28 + Math.random() * 0.36,
        size: 0.45 + Math.random() * 0.65,
        seed: Math.random() * TAU,
      });
    };

    const measureActive = () => {
      if (!activeEl || !activeEl.isConnected) {
        activeEl = null;
        state.engaged = false;
        return false;
      }
      const r = activeEl.getBoundingClientRect();
      // Skip tiny icon/swatch buttons and oversized non-button containers
      if (r.width < 34 || r.height < 26 || r.width > 560 || r.height > 120) {
        return false;
      }
      rect = { left: r.left, top: r.top, width: r.width, height: r.height };
      const cs = window.getComputedStyle(activeEl);
      const rawR = parseFloat(cs.borderTopLeftRadius) || 0;
      radius = clamp(rawR, 0, Math.min(r.width, r.height) / 2);
      return true;
    };

    const frame = (now: number) => {
      raf = 0;
      if (!alive) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      state.time += dt;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const hasRect = measureActive();
      const revealTarget = state.engaged && hasRect ? 1 : 0;
      state.reveal +=
        (revealTarget - state.reveal) *
        (1 - Math.exp(-dt / (revealTarget > state.reveal ? 0.14 : 0.28)));
      state.flash *= Math.exp(-dt / 0.22);

      if (hasRect && (state.reveal > 0.01 || state.flash > 0.01 || pulses.length > 0)) {
        const thickness = 1.5;
        const inset = thickness / 2;
        const innerW = Math.max(1, rect.width - thickness);
        const innerH = Math.max(1, rect.height - thickness);
        const innerR = Math.max(0, radius - inset);
        const shape = buildOutline(innerW, innerH, innerR);
        const total = shape.total;
        const cruise = total / 4;

        state.velocity +=
          ((state.engaged ? cruise : 0) - state.velocity) *
          (1 - Math.exp(-dt / 0.4));
        let extra = 0;
        if (state.lap >= 0) {
          const before = ease(Math.min(1, state.lap / LAP_SEC));
          state.lap += dt;
          extra = (ease(Math.min(1, state.lap / LAP_SEC)) - before) * total;
          if (state.lap >= LAP_SEC) state.lap = -1;
        }
        state.motion = state.velocity + extra / dt;
        state.phase = wrap(state.phase + state.velocity * dt + extra, total);

        ctx.save();
        // Clip strictly to the button's exact outer box & border radius
        ctx.setTransform(dpr, 0, 0, dpr, rect.left * dpr, rect.top * dpr);
        ctx.beginPath();
        ctx.roundRect(0, 0, rect.width, rect.height, radius);
        ctx.clip();

        // Offset by half-stroke so the pink border sits centered inside the exact button edge
        ctx.translate(inset, inset);
        ctx.globalCompositeOperation = "source-over";

        const intensity = state.reveal * (1 + 0.5 * state.flash);
        const speed = Math.abs(state.motion);
        const sign = state.motion >= 0 ? 1 : -1;
        const length = Math.min(speed * 1.1, total * 0.42);

        if (state.flash > 0.01) {
          ctx.lineWidth = thickness + 1;
          ctx.strokeStyle = rgba(PINK_RGB, state.flash * 0.35);
          ctx.beginPath();
          ctx.roundRect(0, 0, innerW, innerH, innerR);
          ctx.stroke();
        }

        drawTrail(shape, state.phase, length, sign, Math.min(1, intensity), thickness);

        for (const p of pulses) {
          const prog = p.age / 0.58;
          const fade = (1 - prog) ** 2;
          const travel = (total / 2) * (1 - (1 - Math.min(1, p.age / 0.44)) ** 2);
          const tail = Math.min(travel, total * 0.16);
          for (const way of [1, -1]) {
            const front = p.origin + way * travel;
            drawTrail(shape, front, tail, way, fade, thickness);
            pointAt(shape, front, point);
            drawHead(point.x, point.y, fade * 0.85, 0.85, thickness);
          }
        }

        pointAt(shape, state.phase, point);
        const twinkle =
          0.84 + 0.16 * Math.sin(state.time * 6.1) * Math.sin(state.time * 2.7);
        drawHead(point.x, point.y, Math.min(1.2, intensity), twinkle, thickness);

        if (state.reveal > 0.1) {
          state.emit += dt * (2 + 4 * Math.min(2, speed / Math.max(1, cruise)));
          while (state.emit > 1) {
            state.emit -= 1;
            spawnDust(point.x, point.y, point.nx, point.ny, state.motion);
          }
        }

        for (let i = dust.length - 1; i >= 0; i--) {
          const m = dust[i];
          m.age += dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.vx *= Math.exp(-dt * 2.4);
          m.vy *= Math.exp(-dt * 2.4);
          if (m.age >= m.life) {
            dust.splice(i, 1);
            continue;
          }
          const left = 1 - m.age / m.life;
          const shimmer = 0.45 + 0.55 * Math.sin(state.time * 20 + m.seed);
          const alpha = left * shimmer * state.reveal * 0.72;
          if (alpha > 0.01) {
            ctx.fillStyle = rgba(PINK_RGB, alpha);
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.size * (0.6 + 0.4 * left), 0, TAU);
            ctx.fill();
          }
        }

        ctx.restore();
      }

      for (let i = pulses.length - 1; i >= 0; i--) {
        pulses[i].age += dt;
        if (pulses[i].age >= 0.58) pulses.splice(i, 1);
      }

      const active =
        state.engaged ||
        state.reveal > 0.01 ||
        state.flash > 0.01 ||
        pulses.length > 0 ||
        dust.length > 0;
      if (active) raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (!raf && alive) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const engage = (el: HTMLElement, clientX?: number, clientY?: number) => {
      const switched = activeEl !== el;
      activeEl = el;
      state.engaged = true;
      if (measureActive() && switched) {
        const innerW = Math.max(1, rect.width - 1.5);
        const innerH = Math.max(1, rect.height - 1.5);
        const shape = buildOutline(innerW, innerH, Math.max(0, radius - 0.75));
        if (clientX !== undefined && clientY !== undefined) {
          state.phase = projectPoint(shape, clientX - rect.left, clientY - rect.top);
        } else {
          state.phase = 0;
        }
        state.velocity = 0;
        state.lap = 0;
        dust.length = 0;
      }
      wake();
    };

    const onPointerMove = (e: PointerEvent) => {
      const target = findButtonTarget(e.target);
      if (target) {
        engage(target, e.clientX, e.clientY);
      } else if (state.engaged) {
        state.engaged = false;
        wake();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      const target = findButtonTarget(e.target);
      if (!target) return;
      engage(target, e.clientX, e.clientY);
      const innerW = Math.max(1, rect.width - 1.5);
      const innerH = Math.max(1, rect.height - 1.5);
      const shape = buildOutline(innerW, innerH, Math.max(0, radius - 0.75));
      pulses.push({
        origin: projectPoint(shape, e.clientX - rect.left, e.clientY - rect.top),
        age: 0,
      });
      if (pulses.length > 4) pulses.shift();
      state.flash = 1;
      wake();
    };

    const onFocusIn = (e: FocusEvent) => {
      const target = findButtonTarget(e.target);
      if (target && target.matches(":focus-visible")) {
        engage(target);
      }
    };

    const onFocusOut = () => {
      if (!document.activeElement?.matches(":focus-visible")) {
        state.engaged = false;
        wake();
      }
    };

    const onScroll = () => {
      if (activeEl) wake();
    };

    const onWindowLeave = () => {
      state.engaged = false;
      wake();
    };

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("focusout", onFocusOut, true);
    document.documentElement.addEventListener("pointerleave", onWindowLeave);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("focusout", onFocusOut, true);
      document.documentElement.removeEventListener("pointerleave", onWindowLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-30 pointer-events-none"
    />
  );
}
