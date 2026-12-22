'use client';

import React, { useCallback, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import './ScrubField.css';

export default function ScrubField({
  label,
  value = 0,
  defaultValue = 0,
  min = 0,
  max = 100,
  step = 1,
  suffix = '',
  disabled = false,
  onChange,
  accentColor = '#f5f5f5',
  className = '',
  style,
}) {
  const isControlled = value !== undefined;
  const [innerVal, setInnerVal] = useState(defaultValue);
  const current = isControlled ? value : innerVal;
  const [dragging, setDragging] = useState(false);
  const [typing, setTyping] = useState(false);
  const [delta, setDelta] = useState(0);
  const [over, setOver] = useState(false);
  const startRef = useRef({ x: 0, val: current });

  const leanMV = useMotionValue(0);
  const leanX = useSpring(leanMV, { stiffness: 420, damping: 28 });

  const clampAndRound = useCallback(
    (v) => {
      const rounded = Math.round(v / step) * step;
      return Math.max(min, Math.min(max, Number(rounded.toFixed(4))));
    },
    [max, min, step]
  );

  const commit = useCallback(
    (next) => {
      const clamped = clampAndRound(next);
      if (!isControlled) setInnerVal(clamped);
      onChange?.(clamped);
      return clamped;
    },
    [clampAndRound, isControlled, onChange]
  );

  const pct = max > min ? Math.max(0, Math.min(100, ((current - min) / (max - min)) * 100)) : 0;

  return (
    <motion.div
      className={`scrub-field ${className}`.trim()}
      data-dragging={dragging ? 'true' : 'false'}
      data-over={over ? 'true' : 'false'}
      data-dirty={current !== defaultValue ? 'true' : 'false'}
      data-disabled={disabled ? 'true' : 'false'}
      data-typing={typing ? 'true' : 'false'}
      style={{ '--sf-accent': accentColor, x: leanX, ...style }}
      onPointerDown={(e) => {
        if (disabled || typing) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        startRef.current = { x: e.clientX, val: current };
        setDragging(true);
        setDelta(0);
      }}
      onPointerMove={(e) => {
        if (!dragging || disabled) return;
        const dx = e.clientX - startRef.current.x;
        const raw = startRef.current.val + (dx / 3) * step;
        const next = commit(raw);
        setDelta(Number((next - startRef.current.val).toFixed(2)));
        const isOver = raw < min || raw > max;
        setOver(isOver);
        leanMV.set(isOver ? Math.max(-8, Math.min(8, (raw < min ? raw - min : raw - max) * 0.2)) : 0);
      }}
      onPointerUp={(e) => {
        if (!dragging) return;
        e.currentTarget.releasePointerCapture?.(e.pointerId);
        setDragging(false);
        setOver(false);
        leanMV.set(0);
      }}
      onDoubleClick={() => {
        if (!disabled) setTyping(true);
      }}
    >
      <div className="scrub-field__track" aria-hidden="true">
        <div className="scrub-field__fill" style={{ width: `${pct}%` }} />
      </div>
      {label ? <span className="scrub-field__handle">{label}</span> : null}
      <input
        type="text"
        inputMode="decimal"
        disabled={disabled}
        readOnly={!typing}
        value={String(current)}
        className="scrub-field__input"
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (!Number.isNaN(parsed)) commit(parsed);
        }}
        onBlur={() => setTyping(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') setTyping(false);
        }}
      />
      {suffix ? <span className="scrub-field__suffix">{suffix}</span> : null}
      <span className="scrub-field__ghost" aria-hidden="true">
        {delta >= 0 ? `+${delta}` : String(delta)}
      </span>
    </motion.div>
  );
}
