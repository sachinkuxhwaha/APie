import React, { useId } from "react";

interface ApieLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZES = {
  sm: "h-4 w-8",
  md: "h-5 w-10",
  lg: "h-8 w-16",
};

export function ApieLogo({ size = "md", className = "" }: ApieLogoProps) {
  // Unique gradient ids so several logos can live on one page
  const uid = useId().replace(/:/g, "");
  const id = (name: string) => `apie-${name}-${uid}`;

  return (
    <svg
      viewBox="0 0 556 278"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${SIZES[size]} select-none ${className}`}
      role="img"
      aria-label="APIe logo"
    >
      <defs>
        {/* A: blue → violet → coral */}
        <linearGradient
          id={id("a")}
          gradientUnits="userSpaceOnUse"
          x1="45"
          y1="100"
          x2="215"
          y2="100"
        >
          <stop offset="0" stopColor="#00AEFF" />
          <stop offset="0.5" stopColor="#7A7AF2" />
          <stop offset="1" stopColor="#FF6B73" />
        </linearGradient>

        {/* Ribbon + top bar: cyan, with a violet/pink pass under the A */}
        <linearGradient
          id={id("ribbon")}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2="556"
          y2="0"
        >
          <stop offset="0" stopColor="#00AEFF" />
          <stop offset="0.09" stopColor="#05ABFF" />
          <stop offset="0.2" stopColor="#4C9CF2" />
          <stop offset="0.35" stopColor="#C77AA8" />
          <stop offset="0.46" stopColor="#7A7DF2" />
          <stop offset="0.6" stopColor="#00B0FF" />
          <stop offset="1" stopColor="#00B6FF" />
        </linearGradient>

        {/* U-shaped leg (A's right leg → bowl → π left leg) */}
        <linearGradient
          id={id("u")}
          gradientUnits="userSpaceOnUse"
          x1="215"
          y1="0"
          x2="375"
          y2="0"
        >
          <stop offset="0" stopColor="#FF6B73" />
          <stop offset="0.4" stopColor="#A67CD0" />
          <stop offset="0.7" stopColor="#7C7CF2" />
          <stop offset="1" stopColor="#1FA5FF" />
        </linearGradient>

        {/* π right leg: cyan → violet → coral (vertical) */}
        <linearGradient
          id={id("leg")}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="45"
          x2="0"
          y2="278"
        >
          <stop offset="0" stopColor="#00B2FF" />
          <stop offset="0.45" stopColor="#8D7BEE" />
          <stop offset="0.75" stopColor="#FF6E78" />
          <stop offset="1" stopColor="#FF6B6B" />
        </linearGradient>
      </defs>

      {/* "A" — left leg, rounded apex, right leg */}
      <path
        fill={`url(#${id("a")})`}
        d="M42 180 L108 18 C114 5 128 0 145 0 C165 0 180 12 188 30
           L212 108 L180 137 L152 44 C148 34 140 34 136 44
           L98 152 C80 158 60 166 42 180 Z"
      />

      {/* Swooping ribbon that rises into the π top bar */}
      <path
        fill={`url(#${id("ribbon")})`}
        d="M0 273 C20 215 48 170 105 162 C150 156 185 152 212 120
           C240 92 262 64 282 42 C290 33 306 8 325 4
           L553 4 L553 45 L312 45
           C295 85 270 130 238 152 C205 178 160 198 118 198
           C80 198 55 225 42 273 Z"
      />

      {/* U-shaped bowl: A's right leg continues under the ribbon into π's left leg */}
      <path
        fill={`url(#${id("u")})`}
        d="M206 186 C225 240 250 278 295 278 C345 278 366 160 380 45
           L352 45 C345 110 335 190 315 222 C300 242 280 238 268 222
           C255 205 247 185 238 166 Z"
      />

      {/* π right leg with hooked foot */}
      <path
        fill={`url(#${id("leg")})`}
        d="M440 45 L487 45 C484 100 477 150 477 200 C477 225 483 236 495 236
           C512 236 524 222 538 201 L555 203 C548 250 525 278 492 278
           C455 278 435 245 435 198 C435 140 438 90 440 45 Z"
      />
    </svg>
  );
}
