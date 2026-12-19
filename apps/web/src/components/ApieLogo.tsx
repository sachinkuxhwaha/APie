import React, { useId } from "react";

interface ApieLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  showName?: boolean;
}

const SIZES = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-8 w-8",
};

const NAME_SIZES = {
  sm: "text-[13px] gap-1.5",
  md: "text-base gap-2",
  lg: "text-2xl gap-3",
};

export function ApieLogo({
  size = "md",
  className = "",
  showName = true,
}: ApieLogoProps) {
  const uid = useId().replace(/:/g, "");
  const gid = `apie-g-${uid}`;

  const mark = (
    <svg
      viewBox="-136 -153 290 290"
      xmlns="http://www.w3.org/2000/svg"
      className={`${SIZES[size]} shrink-0 select-none ${className}`}
      role="img"
      aria-label="APie logo icon"
    >
      <defs>
        <linearGradient
          id={gid}
          gradientUnits="userSpaceOnUse"
          x1="-115"
          y1="-120"
          x2="105"
          y2="95"
        >
          <stop offset="0" stopColor="#4EAAF2" />
          <stop offset="0.5" stopColor="#7F85EA" />
          <stop offset="1" stopColor="#F8787A" />
        </linearGradient>
      </defs>
      <g fill={`url(#${gid})`}>
        <path d="M0,-130 A130,130 0 1 0 88.67,95.07 L63.90,70.30 A95,95 0 1 1 0,-95 Z" />
        <path d="M0,-88 A88,88 0 1 0 58.94,65.34 L40.52,46.92 A62,62 0 1 1 0,-62 Z" />
        <path d="M16,-147 A131,131 0 0 1 105.17,-111.96 L43.53,-50.32 A44,44 0 0 0 16,-60 Z" />
        <path d="M111.96,-105.17 A131,131 0 0 1 147,-16 L60,-16 A44,44 0 0 0 50.32,-43.53 Z" />
        <path d="M62,0 L130,0 A130,130 0 0 1 94.87,88.87 L46.74,40.74 A62,62 0 0 0 62,0 Z" />
      </g>
    </svg>
  );

  if (!showName) return mark;

  return (
    <span className={`inline-flex items-center ${NAME_SIZES[size]}`}>
      {mark}
      <span className="font-semibold leading-none tracking-tight text-slate-900 dark:text-white">
        APie
      </span>
    </span>
  );
}
