'use client';

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import './JellyRadio.css';

const SIZE_CONFIG = {
  sm: { h: 30, px: 11, font: 12 },
  md: { h: 36, px: 15, font: 13 },
};

function JellyChip({
  item,
  index,
  activeIndex,
  hasActive,
  tabIndex,
  swell,
  barge,
  shrink,
  bounce,
  stagger,
  stiffness,
  reducedMotion,
  chipRef,
  onSelect,
  onKeyDown,
}) {
  const isOn = hasActive && index === activeIndex;

  const [isHovered, setIsHovered] = useState(false);

  // Overdamped spring for smooth, blink-free motion
  const damping = useMemo(() => {
    const safeBounce = Math.max(0, Math.min(0.85, bounce));
    const critical = 2 * Math.sqrt(Math.max(120, stiffness));
    return Math.max(12, critical * (1 - safeBounce * 0.5));
  }, [stiffness, bounce]);

  const txMV = useMotionValue(0);
  const scaleMV = useMotionValue(1);

  const tx = useSpring(txMV, { stiffness, damping, mass: 0.75 });
  const scale = useSpring(scaleMV, { stiffness: Math.min(stiffness, 520), damping: Math.max(24, damping), mass: 0.65 });

  useEffect(() => {
    let timer;

    const applyTargets = () => {
      const hoverBoost = isHovered && !item.disabled ? 0.1 : 0;

      if (!hasActive) {
        txMV.set(0);
        scaleMV.set(1 + hoverBoost);
        return;
      }

      const diff = index - activeIndex;
      if (diff === 0) {
        txMV.set(0);
        scaleMV.set(1 + Math.max(swell, hoverBoost));
      } else {
        const dist = Math.abs(diff);
        const dir = diff > 0 ? 1 : -1;
        const falloff = Math.pow(0.55, dist - 1);
        txMV.set(barge > 0 ? dir * barge * falloff : 0);
        scaleMV.set(isHovered && !item.disabled ? 1 + hoverBoost : 1 - shrink * Math.min(1, falloff));
      }
    };

    if (reducedMotion) {
      txMV.jump(0);
      scaleMV.jump(1);
      return;
    }

    const delay = stagger > 0 && hasActive ? Math.abs(index - activeIndex) * stagger : 0;
    if (delay > 0) {
      timer = setTimeout(applyTargets, delay);
    } else {
      applyTargets();
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [
    activeIndex,
    barge,
    hasActive,
    index,
    isHovered,
    item.disabled,
    reducedMotion,
    shrink,
    stagger,
    swell,
    txMV,
    scaleMV,
  ]);

  return (
    <motion.button
      ref={chipRef}
      type="button"
      role="radio"
      aria-checked={isOn}
      tabIndex={tabIndex}
      disabled={Boolean(item.disabled)}
      title={item.title}
      data-on={isOn ? 'true' : 'false'}
      className="jelly-radio__chip no-pill"
      style={
        reducedMotion
          ? { zIndex: isHovered ? 10 : isOn ? 5 : 1 }
          : {
              x: tx,
              scale,
              zIndex: isHovered ? 10 : isOn ? 5 : 1,
            }
      }
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      onClick={() => {
        if (!item.disabled) onSelect(item.value, index);
      }}
      onKeyDown={(e) => onKeyDown(e, index)}
    >
      <span className="jelly-radio__skin">
        {item.icon ? <span className="jelly-radio__icon">{item.icon}</span> : null}
        <span className="jelly-radio__label">{item.label}</span>
      </span>
    </motion.button>
  );
}

export default function JellyRadio({
  items = [],
  value,
  defaultValue,
  onChange,
  allowNone = false,
  disabled = false,
  chipColor = '#1c1c1e',
  activeColor = '#f5f5f5',
  textColor = '#f5f5f5',
  activeTextColor = '#18181b',
  size = 'md',
  gap = 8,
  radius = 18,
  swell = 0.2,
  barge = 6,
  shrink = 0.05,
  jelly = 1,
  bounce = 0.25,
  stagger = 22,
  stiffness = 580,
  ariaLabel,
  className = '',
  style,
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const isControlled = value !== undefined;
  const [innerValue, setInnerValue] = useState(
    defaultValue !== undefined ? defaultValue : allowNone ? null : items[0]?.value
  );
  const currentValue = isControlled ? value : innerValue;

  const activeIndex = useMemo(() => {
    if (currentValue === null || currentValue === undefined) return -1;
    return items.findIndex((it) => it.value === currentValue);
  }, [items, currentValue]);

  const hasActive = activeIndex >= 0;
  const rootRef = useRef(null);
  const chipRefs = useRef([]);
  const [pad, setPad] = useState({ x: 8, y: 4 });

  const sizeVars = SIZE_CONFIG[size] || SIZE_CONFIG.md;

  // Measure chips so swollen + barged chips never clip on container edges
  useLayoutEffect(() => {
    const measure = () => {
      let maxW = 64;
      let maxH = sizeVars.h;
      for (const el of chipRefs.current) {
        if (!el) continue;
        maxW = Math.max(maxW, el.offsetWidth || 0);
        maxH = Math.max(maxH, el.offsetHeight || 0);
      }
      const visualGrow = Math.max(swell, 0.12);
      const padX = Math.max(8, Math.ceil((maxW * visualGrow) / 2 + barge + 4));
      const padY = Math.max(6, Math.ceil((maxH * visualGrow) / 2 + 4));
      setPad((prev) => (prev.x === padX && prev.y === padY ? prev : { x: padX, y: padY }));
    };
    measure();
    if (typeof ResizeObserver !== 'undefined' && rootRef.current) {
      const ro = new ResizeObserver(measure);
      ro.observe(rootRef.current);
      return () => ro.disconnect();
    }
    return undefined;
  }, [items, sizeVars.h, swell, barge]);

  const handleSelect = useCallback(
    (nextVal) => {
      if (disabled) return;
      if (!isControlled) setInnerValue(nextVal);
      onChange?.(nextVal);
    },
    [disabled, isControlled, onChange]
  );

  const handleKeyDown = useCallback(
    (e, idx) => {
      if (disabled || !items.length) return;
      const enabledIndices = items
        .map((it, i) => (!it.disabled ? i : -1))
        .filter((i) => i >= 0);
      if (!enabledIndices.length) return;

      let targetIdx = -1;
      const pos = enabledIndices.indexOf(idx);

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        targetIdx = enabledIndices[(pos + 1) % enabledIndices.length];
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        targetIdx =
          enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length];
      } else if (e.key === 'Home') {
        e.preventDefault();
        targetIdx = enabledIndices[0];
      } else if (e.key === 'End') {
        e.preventDefault();
        targetIdx = enabledIndices[enabledIndices.length - 1];
      }

      if (targetIdx >= 0) {
        const nextItem = items[targetIdx];
        if (nextItem) {
          handleSelect(nextItem.value);
          chipRefs.current[targetIdx]?.focus();
        }
      }
    },
    [disabled, handleSelect, items]
  );

  const firstEnabledIdx = useMemo(
    () => items.findIndex((it) => !it.disabled),
    [items]
  );

  const rootStyle = {
    '--jr-gap': `${gap}px`,
    '--jr-pad-x': `${pad.x}px`,
    '--jr-pad-y': `${pad.y}px`,
    '--jr-h': `${sizeVars.h}px`,
    '--jr-px': `${sizeVars.px}px`,
    '--jr-font': `${sizeVars.font}px`,
    '--jr-radius': `${radius}px`,
    '--jr-chip': chipColor,
    '--jr-active': activeColor,
    '--jr-text': textColor,
    '--jr-active-text': activeTextColor,
    ...style,
  };

  return (
    <div
      ref={rootRef}
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      data-disabled={disabled ? 'true' : undefined}
      className={`jelly-radio ${className}`.trim()}
      style={rootStyle}
    >
      {items.map((item, idx) => {
        const isTabStop = hasActive ? idx === activeIndex : idx === firstEnabledIdx;
        return (
          <JellyChip
            key={String(item.value)}
            item={item}
            index={idx}
            activeIndex={activeIndex}
            hasActive={hasActive}
            tabIndex={isTabStop ? 0 : -1}
            swell={swell}
            barge={barge}
            shrink={shrink}
            jelly={jelly}
            bounce={bounce}
            stagger={stagger}
            stiffness={stiffness}
            reducedMotion={reducedMotion}
            chipRef={(el) => {
              chipRefs.current[idx] = el;
            }}
            onSelect={handleSelect}
            onKeyDown={handleKeyDown}
          />
        );
      })}
    </div>
  );
}
