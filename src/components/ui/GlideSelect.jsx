'use client';

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon, StarIcon } from '@hugeicons/core-free-icons';
import './GlideSelect.css';

const SIZE_MAP = {
  sm: { chip: 34, row: 32, font: 12, radius: 10, innerRadius: 7 },
  md: { chip: 38, row: 34, font: 13, radius: 12, innerRadius: 8 },
  lg: { chip: 40, row: 44, font: 14, radius: 12, innerRadius: 8 },
};

export default function GlideSelect({
  options = [],
  value,
  defaultValue,
  onChange,
  onActiveChange,
  onOpenChange,
  placeholder = 'Select…',
  disabled = false,
  size = 'md',
  maxHeight,
  menuWidth,
  align = 'left',
  surfaceColor = '#1c1c1f',
  highlightColor = '#303033',
  textColor = '#f5f5f5',
  accentColor = '#f5f5f5',
  glideMs = 220,
  ariaLabel,
  className = '',
  style,
  triggerStyle,
  renderValue,
}) {
  const uid = useId();
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuPortalRef = useRef(null);
  const listRef = useRef(null);
  const pillRef = useRef(null);
  const optionRefs = useRef([]);
  const closeTimerRef = useRef(null);
  const swapTimerRef = useRef(null);
  const typeBufferRef = useRef({ text: '', timer: null });
  const pillVisibleRef = useRef(false);
  const isPointerDownRef = useRef(false);

  const isControlled = value !== undefined;
  const [innerValue, setInnerValue] = useState(defaultValue);
  const currentValue = isControlled ? value : innerValue;

  const [portalReady, setPortalReady] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState('bottom');
  const [computedAlign, setComputedAlign] = useState(align);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 200, maxH: 300 });
  const [activeIdx, setActiveIdx] = useState(-1);
  const [swapping, setSwapping] = useState(false);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  const sizeCfg = SIZE_MAP[size] || SIZE_MAP.md;

  const selectedIndex = useMemo(
    () => options.findIndex((o) => o.value === currentValue),
    [options, currentValue]
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  const notifyActive = useCallback(
    (idx) => {
      if (!onActiveChange) return;
      if (idx >= 0 && options[idx] && !options[idx].disabled) {
        onActiveChange(options[idx].value);
      } else {
        onActiveChange(null);
      }
    },
    [onActiveChange, options]
  );

  const setActive = useCallback(
    (idx) => {
      setActiveIdx((prev) => {
        if (prev === idx) return prev;
        return idx;
      });
      notifyActive(idx);
    },
    [notifyActive]
  );

  const updatePlacement = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const pad = 10;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const desiredW =
      typeof menuWidth === 'number'
        ? menuWidth
        : Math.max(rect.width || 176, 176);
    const width = Math.min(desiredW, Math.max(160, vw - pad * 2));

    const spaceBelow = vh - rect.bottom - pad - 6;
    const spaceAbove = rect.top - pad - 6;
    const approxMenuH = Math.min(options.length * (sizeCfg.row + 1) + 12, 320);

    const openUp = spaceBelow < Math.min(approxMenuH, 200) && spaceAbove > spaceBelow;
    const availH = Math.max(120, openUp ? spaceAbove : spaceBelow);
    const maxH = Math.min(340, availH);
    const renderedH = Math.min(approxMenuH, maxH);

    let left = align === 'right' ? rect.right - width : rect.left;
    left = Math.max(pad, Math.min(vw - width - pad, left));

    const top = openUp
      ? Math.max(pad, rect.top - 6 - renderedH)
      : Math.min(vh - pad - renderedH, rect.bottom + 6);

    setSide(openUp ? 'top' : 'bottom');
    setComputedAlign(align === 'right' ? 'right' : 'left');
    setMenuPos({ top, left, width, maxH });
  }, [align, menuWidth, options.length, sizeCfg.row]);

  const openMenu = useCallback(() => {
    if (disabled) return;
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    updatePlacement();
    pillVisibleRef.current = false;
    setMounted(true);
    requestAnimationFrame(() => {
      setOpen(true);
      const startIdx = selectedIndex >= 0 ? selectedIndex : 0;
      setActiveIdx(startIdx);
      onOpenChange?.(true);
      requestAnimationFrame(() => {
        listRef.current?.focus({ preventScroll: true });
      });
    });
  }, [disabled, onOpenChange, selectedIndex, updatePlacement]);

  const closeMenu = useCallback(
    (revertFocus = false, keepSelection = false) => {
      if (!keepSelection) {
        onActiveChange?.(null);
      }
      setOpen(false);
      setActiveIdx(-1);
      pillVisibleRef.current = false;
      onOpenChange?.(false);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => {
        setMounted(false);
      }, 150);
      if (revertFocus) {
        triggerRef.current?.focus();
      }
    },
    [onActiveChange, onOpenChange]
  );

  const commitOption = useCallback(
    (idx, fromPointer = false) => {
      const opt = options[idx];
      if (!opt || opt.disabled) return;
      if (!isControlled) setInnerValue(opt.value);
      onChange?.(opt.value);
      if (fromPointer) {
        if (swapTimerRef.current) clearTimeout(swapTimerRef.current);
        setSwapping(true);
        swapTimerRef.current = setTimeout(() => setSwapping(false), 240);
      }
      closeMenu(true, true);
    },
    [closeMenu, isControlled, onChange, options]
  );

  // Move glide pill to active option respecting scrollTop inside scrollable list
  useLayoutEffect(() => {
    const pill = pillRef.current;
    const list = listRef.current;
    if (!pill || !list) return;

    if (!open || activeIdx < 0 || !optionRefs.current[activeIdx]) {
      pill.style.opacity = '0';
      pillVisibleRef.current = false;
      return;
    }

    const optEl = optionRefs.current[activeIdx];
    const top = optEl.offsetTop;
    const h = optEl.offsetHeight || sizeCfg.row;

    pill.style.height = `${h}px`;
    if (!pillVisibleRef.current) {
      // Transition order in CSS is transform, opacity — "0ms, 150ms" snaps position then fades in
      pill.style.transitionDuration = '0ms, 150ms';
      pill.style.transform = `translateY(${top}px)`;
      // Force layout so next move glides smoothly
      void pill.offsetHeight;
      pill.style.opacity = '1';
      pillVisibleRef.current = true;
    } else {
      pill.style.transitionDuration = `${glideMs}ms, 150ms`;
      pill.style.transform = `translateY(${top}px)`;
      pill.style.opacity = '1';
    }
  }, [activeIdx, glideMs, open, sizeCfg.row, options.length]);

  // Outside click, scroll & resize handlers
  useEffect(() => {
    if (!open) return;
    const onOutside = (e) => {
      const target = e.target;
      if (
        rootRef.current?.contains(target) ||
        menuPortalRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false, false);
    };
    const onWinChange = () => updatePlacement();
    document.addEventListener('pointerdown', onOutside);
    window.addEventListener('resize', onWinChange);
    window.addEventListener('scroll', onWinChange, true);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      window.removeEventListener('resize', onWinChange);
      window.removeEventListener('scroll', onWinChange, true);
    };
  }, [closeMenu, open, updatePlacement]);

  useEffect(() => {
    const typeBuffer = typeBufferRef.current;
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      if (swapTimerRef.current) clearTimeout(swapTimerRef.current);
      if (typeBuffer.timer) clearTimeout(typeBuffer.timer);
    };
  }, []);

  const findIndexFromPointerY = useCallback(
    (clientY) => {
      const list = listRef.current;
      if (!list || !options.length) return -1;
      const rect = list.getBoundingClientRect();
      const yInList = clientY - rect.top + list.scrollTop;
      for (let i = 0; i < optionRefs.current.length; i += 1) {
        const el = optionRefs.current[i];
        if (!el) continue;
        if (yInList >= el.offsetTop && yInList <= el.offsetTop + el.offsetHeight) {
          return i;
        }
      }
      if (yInList < 0) return 0;
      return options.length - 1;
    },
    [options.length]
  );

  const handleListKeyDown = useCallback(
    (e) => {
      if (!options.length) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true, false);
        return;
      }
      if (e.key === 'Tab') {
        closeMenu(false, false);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        let next = activeIdx < 0 ? 0 : (activeIdx + 1) % options.length;
        for (let guard = 0; guard < options.length; guard += 1) {
          if (!options[next]?.disabled) break;
          next = (next + 1) % options.length;
        }
        setActive(next);
        optionRefs.current[next]?.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        let prev =
          activeIdx < 0
            ? options.length - 1
            : (activeIdx - 1 + options.length) % options.length;
        for (let guard = 0; guard < options.length; guard += 1) {
          if (!options[prev]?.disabled) break;
          prev = (prev - 1 + options.length) % options.length;
        }
        setActive(prev);
        optionRefs.current[prev]?.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (e.key === 'Home') {
        e.preventDefault();
        const first = options.findIndex((o) => !o.disabled);
        if (first >= 0) {
          setActive(first);
          optionRefs.current[first]?.scrollIntoView({ block: 'nearest' });
        }
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        for (let i = options.length - 1; i >= 0; i -= 1) {
          if (!options[i]?.disabled) {
            setActive(i);
            optionRefs.current[i]?.scrollIntoView({ block: 'nearest' });
            break;
          }
        }
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (activeIdx >= 0) commitOption(activeIdx, false);
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const buf = typeBufferRef.current;
        if (buf.timer) clearTimeout(buf.timer);
        buf.text += e.key.toLowerCase();
        buf.timer = setTimeout(() => {
          buf.text = '';
        }, 550);
        const match = options.findIndex(
          (o) => !o.disabled && String(o.value).toLowerCase().startsWith(buf.text)
        );
        if (match >= 0) {
          setActive(match);
          optionRefs.current[match]?.scrollIntoView({ block: 'nearest' });
        }
      }
    },
    [activeIdx, closeMenu, commitOption, options, setActive]
  );

  const rootStyle = {
    '--gs-chip': `${sizeCfg.chip}px`,
    '--gs-row': `${sizeCfg.row}px`,
    '--gs-font': `${sizeCfg.font}px`,
    '--gs-radius': `${sizeCfg.radius}px`,
    '--gs-inner-radius': `${sizeCfg.innerRadius}px`,
    '--gs-surface': surfaceColor,
    '--gs-highlight': highlightColor,
    '--gs-text': textColor,
    '--gs-accent': accentColor,
    '--gs-glide': `${glideMs}ms`,
    '--gs-origin': `${side === 'top' ? 'bottom' : 'top'} ${computedAlign}`,
    ...(menuWidth ? { '--gs-menu-w': typeof menuWidth === 'number' ? `${menuWidth}px` : menuWidth } : {}),
    ...style,
  };

  const labelContent = selectedOption
    ? renderValue
      ? renderValue(selectedOption)
      : selectedOption.label
    : placeholder;

  const listStyle = maxHeight
    ? {
        maxHeight: typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight,
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        touchAction: 'pan-y',
      }
    : undefined;

  return (
    <div
      ref={rootRef}
      data-disabled={disabled ? '' : undefined}
      data-swap={swapping ? '' : undefined}
      className={`glide-select ${className}`.trim()}
      style={rootStyle}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${uid}-list` : undefined}
        className="glide-select__trigger no-pill"
        style={triggerStyle}
        onClick={() => {
          if (open) closeMenu(false, false);
          else openMenu();
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openMenu();
          }
        }}
      >
        <span
          className="glide-select__label"
          data-empty={!selectedOption ? '' : undefined}
        >
          {labelContent}
        </span>
        <span className="glide-select__chevron" aria-hidden="true">
          <HugeiconsIcon icon={ArrowDown01Icon} size={15} strokeWidth={2} />
        </span>
      </button>

      {portalReady && mounted
        ? createPortal(
            <div
              ref={menuPortalRef}
              className="glide-select__menu"
              data-state={open ? 'open' : 'closed'}
              data-side={side}
              data-align={computedAlign}
              style={{
                ...rootStyle,
                position: 'fixed',
                top: `${menuPos.top}px`,
                left: `${menuPos.left}px`,
                bottom: 'auto',
                right: 'auto',
                width: `${menuPos.width}px`,
                zIndex: 9998,
              }}
            >
              <div
                ref={listRef}
                id={`${uid}-list`}
                role="listbox"
                tabIndex={-1}
                aria-label={ariaLabel}
                aria-activedescendant={
                  activeIdx >= 0 ? `${uid}-opt-${activeIdx}` : undefined
                }
                className="glide-select__list no-scrollbar"
                style={{
                  ...listStyle,
                  maxHeight: maxHeight
                    ? `min(${typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight}, ${menuPos.maxH}px)`
                    : `${menuPos.maxH}px`,
                  overflowY: 'auto',
                  overscrollBehavior: 'contain',
                  touchAction: 'pan-y',
                }}
                onKeyDown={handleListKeyDown}
                onPointerMove={(e) => {
                  if (e.pointerType === 'touch' && !isPointerDownRef.current) return;
                  const idx = findIndexFromPointerY(e.clientY);
                  if (idx >= 0 && !options[idx]?.disabled) {
                    setActive(idx);
                  }
                }}
                onPointerDown={(e) => {
                  if (e.pointerType === 'touch') return;
                  isPointerDownRef.current = true;
                }}
                onPointerUp={() => {
                  isPointerDownRef.current = false;
                }}
                onPointerLeave={() => {
                  isPointerDownRef.current = false;
                  if (onActiveChange) onActiveChange(null);
                }}
              >
                <div ref={pillRef} className="glide-select__pill" aria-hidden="true" />
                {options.map((opt, idx) => {
                  const isSelected = idx === selectedIndex;
                  return (
                    <div
                      key={String(opt.value)}
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      id={`${uid}-opt-${idx}`}
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={opt.disabled || undefined}
                      className="glide-select__option"
                      style={opt.disabled ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                      onMouseEnter={() => {
                        if (!opt.disabled) setActive(idx);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        commitOption(idx, true);
                      }}
                    >
                      <span className="glide-select__name">{opt.label}</span>
                      {opt.tag ? <span className="glide-select__tag">{opt.tag}</span> : null}
                      <span
                        className="glide-select__check"
                        data-on={isSelected ? '' : undefined}
                        aria-hidden="true"
                      >
                        <HugeiconsIcon icon={StarIcon} size={13} strokeWidth={2} />
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
