"use client";

import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  icon?: React.ReactNode;
  className?: string;
  buttonClassName?: string;
  align?: "left" | "right";
}

interface MenuCoords {
  top: number;
  left: number;
  width: number;
  openUpward: boolean;
}

export const CustomSelect = React.memo(function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "Select option",
  icon,
  className = "",
  buttonClassName = "",
  align = "left",
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<MenuCoords>({
    top: 0,
    left: 0,
    width: 208,
    openUpward: false,
  });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  const selected = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value],
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const maxViewportWidth = window.innerWidth - 16;
    const width = Math.min(Math.max(rect.width, 192), maxViewportWidth);
    const estimatedHeight = Math.min(options.length * 40 + 16, 260);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    let left = align === "right" ? rect.right - width : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));

    setCoords({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left,
      width,
      openUpward,
    });
  }, [align, options.length]);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    // Throttle scroll/resize recalculations via rAF to prevent layout thrashing
    const scheduleUpdate = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        updatePosition();
      });
    };

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        buttonRef.current &&
        !buttonRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    window.addEventListener("resize", scheduleUpdate, { passive: true });
    window.addEventListener("scroll", scheduleUpdate, {
      capture: true,
      passive: true,
    });
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("scroll", scheduleUpdate, true);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, updatePosition]);

  return (
    <div className={`relative inline-block max-w-full ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full min-w-0 inline-flex items-center justify-between gap-2 sm:gap-2.5 text-xs font-medium bg-white/95 dark:bg-apie-surface/95 hover:bg-slate-50 dark:hover:bg-slate-800/90 border border-slate-300/90 dark:border-slate-700/90 hover:border-sky-400 dark:hover:border-sky-500/60 rounded-xl px-3 sm:px-3.5 py-2 text-slate-900 dark:text-slate-100 shadow-2xs transition-all ${
          open
            ? "border-sky-500 ring-2 ring-sky-500/15 dark:border-sky-400"
            : ""
        } ${buttonClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {icon && (
            <span className="text-sky-600 dark:text-sky-400 shrink-0">
              {icon}
            </span>
          )}
          <span className="truncate font-semibold">
            {selected ? selected.label : placeholder}
          </span>
          {selected?.sublabel && (
            <span className="hidden sm:inline font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              {selected.sublabel}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-sky-500" : ""
          }`}
        />
      </button>

      {open &&
        mounted &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
              transform: coords.openUpward ? "translateY(-100%)" : undefined,
              zIndex: 9999,
            }}
            className="max-h-64 overflow-y-auto overscroll-contain rounded-xl bg-white dark:bg-apie-panel border border-slate-200 dark:border-slate-700 shadow-2xl py-1.5 backdrop-blur-md"
          >
            {options.length === 0 ? (
              <div className="px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                No options available
              </div>
            ) : (
              options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? "bg-sky-50/90 dark:bg-sky-500/15 text-sky-900 dark:text-sky-200 font-semibold"
                        : "text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/80"
                    }`}
                  >
                    <div className="min-w-0 truncate">
                      <span className="block truncate">{opt.label}</span>
                      {opt.sublabel && (
                        <span className="block font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {opt.sublabel}
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>,
          document.body,
        )}
    </div>
  );
});
