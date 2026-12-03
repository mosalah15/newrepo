import React from "react";

interface BrandMarkProps {
  size?: number;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 24, className = "" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="fluxget-bg" x1="3" y1="2" x2="29" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#7C7CFF" />
        <stop offset="52%" stopColor="#5B5BD6" />
        <stop offset="100%" stopColor="#3B3BA8" />
      </linearGradient>
      <linearGradient id="fluxget-arrow" x1="20" y1="13" x2="20" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#A5F3FC" />
        <stop offset="100%" stopColor="#67E8F9" />
      </linearGradient>
    </defs>

    {/* Squircle badge */}
    <rect x="2" y="2" width="28" height="28" rx="8.5" fill="url(#fluxget-bg)" />
    <rect
      x="2.6"
      y="2.6"
      width="26.8"
      height="26.8"
      rx="7.9"
      stroke="white"
      strokeOpacity="0.22"
      strokeWidth="1.2"
    />

    {/* Crisp geometric "F" monogram */}
    <path
      d="M9.2 10.2C9.2 9.4268 9.8268 8.8 10.6 8.8H21.8C22.5732 8.8 23.2 9.4268 23.2 10.2C23.2 10.9732 22.5732 11.6 21.8 11.6H12.2V14.7H15.8C16.5732 14.7 17.2 15.3268 17.2 16.1C17.2 16.8732 16.5732 17.5 15.8 17.5H12.2V22.2C12.2 22.9732 11.5732 23.6 10.8 23.6H10.6C9.8268 23.6 9.2 22.9732 9.2 22.2V10.2Z"
      fill="white"
    />

    {/* Interlocking high-speed flux download arrow */}
    <path
      d="M20.1 14.3V21.7"
      stroke="url(#fluxget-arrow)"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <path
      d="M16.9 19.1L20.1 22.4L23.3 19.1"
      stroke="url(#fluxget-arrow)"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const BrandLockup: React.FC<{ compact?: boolean; showIcon?: boolean }> = ({
  compact = false,
  showIcon = true,
}) => (
  <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
    {showIcon && <BrandMark size={compact ? 26 : 30} className="shrink-0 drop-shadow-xs" />}
    <div className="leading-none">
      <span className="text-[15px] font-bold tracking-tight text-[var(--fl-text)] whitespace-nowrap">
        FluxGet
      </span>
    </div>
  </div>
);
