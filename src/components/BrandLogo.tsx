import React from "react";
import Image from "next/image";

export interface BrandLogoProps {
  variant?: "horizontal" | "stacked" | "icon";
  compact?: boolean;
  hideSubtitleOnMobile?: boolean;
  priority?: boolean;
  className?: string;
}

export function BrandLogoMark({
  size = 40,
  priority = false,
  className = "h-10 w-10",
}: {
  size?: number;
  priority?: boolean;
  className?: string;
}) {
  return (
    <Image
      src="/images/logo-icon.png"
      alt="Logo SisiMasjid"
      width={size}
      height={size}
      priority={priority}
      className={`shrink-0 object-contain select-none ${className}`.trim()}
    />
  );
}

export function BrandLogo({
  variant = "horizontal",
  compact = false,
  hideSubtitleOnMobile = false,
  priority = false,
  className = "",
}: BrandLogoProps) {
  const hasDisplayClass = /\b(hidden|block|inline-block|flex|inline-flex|grid)\b/.test(
    className
  );
  const inlineFlexDisplay = hasDisplayClass ? "" : "inline-flex";
  const stackedDisplay = hasDisplayClass ? "" : "inline-flex";

  if (variant === "icon") {
    return (
      <span
        className={`${inlineFlexDisplay} shrink-0 items-center ${className}`.trim()}
      >
        <BrandLogoMark
          size={compact ? 32 : 40}
          priority={priority}
          className={
            compact ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-xl lg:h-10 lg:w-10"
          }
        />
      </span>
    );
  }

  if (variant === "stacked") {
    return (
      <div
        className={`${stackedDisplay} flex-col items-center text-center ${className}`.trim()}
      >
        <BrandLogoMark
          size={56}
          priority={priority}
          className="h-14 w-14 rounded-2xl shadow-xs"
        />
        <span className="mt-2.5 block text-lg font-extrabold tracking-tight text-[#042F2E]">
          SisiMasjid
        </span>
        <span className="block text-xs font-medium tracking-wide text-[#64748B]">
          Sistem Informasi Masjid
        </span>
      </div>
    );
  }

  return (
    <span
      className={`${inlineFlexDisplay} shrink-0 items-center ${
        compact ? "gap-2.5" : "gap-2.5 lg:gap-3"
      } ${className}`.trim()}
    >
      <BrandLogoMark
        size={compact ? 36 : 40}
        priority={priority}
        className={
          compact ? "h-9 w-9 rounded-xl" : "h-9 w-9 rounded-xl lg:h-10 lg:w-10"
        }
      />
      <span className="leading-tight">
        <span
          className={`block font-extrabold tracking-tight text-[#042F2E] ${
            compact ? "text-sm" : "text-sm lg:text-base"
          }`}
        >
          SisiMasjid
        </span>
        <span
          className={`${
            hideSubtitleOnMobile ? "hidden lg:block" : "block"
          } text-[11px] font-medium tracking-wide text-[#64748B]`}
        >
          Sistem Informasi Masjid
        </span>
      </span>
    </span>
  );
}
