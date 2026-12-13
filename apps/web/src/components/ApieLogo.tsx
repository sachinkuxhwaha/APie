import React from "react";

interface ApieLogoProps {
  size?: "sm" | "md";
}

export function ApieLogo({ size = "md" }: ApieLogoProps) {
  const dimensions = size === "sm" ? "w-8 h-6" : "w-10 h-7";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {/* Custom SVG matching the Aπ continuous gradient logo */}
      <svg
        viewBox="0 0 120 76"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={dimensions}
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id="apieLogoGrad"
            x1="6"
            y1="68"
            x2="114"
            y2="12"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#0EA5E9" />
            <stop offset="48%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#F43F5E" />
          </linearGradient>
        </defs>
        {/* Continuous A + π ribbon */}
        <path
          d="M10 66 L30 16 C33 9 41 9 44 16 L58 54 C62 64 72 64 74 52 L74 14 M54 14 L112 14 M94 14 L94 52 C94 63 105 66 112 58 M16 47 C29 44 41 37 49 29"
          stroke="url(#apieLogoGrad)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="flex items-baseline gap-1.5">
        <span className="text-lg font-bold tracking-tight text-slate-800">
          APie
        </span>
        <span className="hidden sm:inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-sky-50 text-sky-600 border border-sky-200/70">
          v1.0
        </span>
      </div>
    </div>
  );
}
