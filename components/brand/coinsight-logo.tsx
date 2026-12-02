import { useId } from "react";
import { cn } from "@/lib/utils";

export type CoinsightLogoSize = "sm" | "md" | "lg";
export type CoinsightLogoTheme = "auto" | "light" | "dark";

const MARK_SIZE_CLASSES: Record<CoinsightLogoSize, string> = {
  sm: "size-7",
  md: "size-8",
  lg: "size-9",
};

const WORDMARK_SIZE_CLASSES: Record<CoinsightLogoSize, string> = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-base",
};

interface CoinsightMarkProps {
  size?: CoinsightLogoSize;
  theme?: CoinsightLogoTheme;
  className?: string;
}

export function CoinsightMark({
  size = "md",
  theme = "auto",
  className,
}: CoinsightMarkProps) {
  const uid = useId();
  const lightBgId = `${uid}-bg-l`;
  const lightCoinId = `${uid}-coin-l`;
  const lightPrismId = `${uid}-prism-l`;
  const darkBgId = `${uid}-bg-d`;
  const darkRimId = `${uid}-rim-d`;
  const darkCoinId = `${uid}-coin-d`;
  const darkPrismId = `${uid}-prism-d`;

  const showLight = theme === "auto" || theme === "light";
  const showDark = theme === "auto" || theme === "dark";

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center",
        MARK_SIZE_CLASSES[size],
        className
      )}
      aria-hidden="true"
    >
      {showLight && (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 512 512"
          fill="none"
          className={cn(
            "size-full drop-shadow-[0_1px_2px_rgba(75,56,216,0.12)]",
            theme === "auto" && "dark:hidden"
          )}
        >
          <defs>
            <linearGradient
              id={lightBgId}
              x1="0"
              y1="0"
              x2="512"
              y2="512"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#F1F4FC" />
            </linearGradient>
            <linearGradient
              id={lightCoinId}
              x1="88"
              y1="92"
              x2="364"
              y2="420"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#4B38D8" />
              <stop offset="55%" stopColor="#6D5CE8" />
              <stop offset="100%" stopColor="#3B82F6" />
            </linearGradient>
            <linearGradient
              id={lightPrismId}
              x1="292"
              y1="188"
              x2="428"
              y2="324"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#0D9488" />
              <stop offset="100%" stopColor="#14B8A6" />
            </linearGradient>
          </defs>
          <rect
            x="12"
            y="12"
            width="488"
            height="488"
            rx="112"
            fill={`url(#${lightBgId})`}
          />
          <rect
            x="16"
            y="16"
            width="480"
            height="480"
            rx="108"
            stroke="#6D5CE8"
            strokeOpacity="0.2"
            strokeWidth="12"
          />
          <path
            d="M 364.79 137.21 A 168 168 0 1 0 364.79 374.79 L 319.54 329.54 A 104 104 0 1 1 319.54 182.46 Z"
            fill={`url(#${lightCoinId})`}
          />
          <rect
            x="308"
            y="204"
            width="104"
            height="104"
            rx="14"
            transform="rotate(45 360 256)"
            fill={`url(#${lightPrismId})`}
          />
          <circle cx="360" cy="256" r="18" fill="#FFFFFF" />
        </svg>
      )}

      {showDark && (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 512 512"
          fill="none"
          className={cn(
            "size-full drop-shadow-[0_2px_6px_rgba(0,0,0,0.4)]",
            theme === "auto" && "hidden dark:block"
          )}
        >
          <defs>
            <linearGradient
              id={darkBgId}
              x1="0"
              y1="0"
              x2="512"
              y2="512"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#151D32" />
              <stop offset="55%" stopColor="#0C111E" />
              <stop offset="100%" stopColor="#080B12" />
            </linearGradient>
            <linearGradient
              id={darkRimId}
              x1="0"
              y1="0"
              x2="512"
              y2="512"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#B0A4FF" stopOpacity="0.48" />
              <stop offset="50%" stopColor="#8B7CFF" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#42D6C5" stopOpacity="0.38" />
            </linearGradient>
            <linearGradient
              id={darkCoinId}
              x1="88"
              y1="92"
              x2="364"
              y2="420"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#B0A4FF" />
              <stop offset="52%" stopColor="#8B7CFF" />
              <stop offset="100%" stopColor="#60A5FA" />
            </linearGradient>
            <linearGradient
              id={darkPrismId}
              x1="292"
              y1="188"
              x2="428"
              y2="324"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#2DD4BF" />
              <stop offset="100%" stopColor="#5EEAD4" />
            </linearGradient>
          </defs>
          <rect
            x="12"
            y="12"
            width="488"
            height="488"
            rx="112"
            fill={`url(#${darkBgId})`}
          />
          <rect
            x="16"
            y="16"
            width="480"
            height="480"
            rx="108"
            stroke={`url(#${darkRimId})`}
            strokeWidth="12"
          />
          <path
            d="M 364.79 137.21 A 168 168 0 1 0 364.79 374.79 L 319.54 329.54 A 104 104 0 1 1 319.54 182.46 Z"
            fill={`url(#${darkCoinId})`}
          />
          <rect
            x="308"
            y="204"
            width="104"
            height="104"
            rx="14"
            transform="rotate(45 360 256)"
            fill={`url(#${darkPrismId})`}
          />
          <circle cx="360" cy="256" r="18" fill="#0B101C" />
        </svg>
      )}
    </span>
  );
}

interface CoinsightLogoProps {
  size?: CoinsightLogoSize;
  theme?: CoinsightLogoTheme;
  subtitle?: string;
  subtitleUppercase?: boolean;
  wordmarkClassName?: string;
  className?: string;
}

export function CoinsightLogo({
  size = "md",
  theme = "auto",
  subtitle,
  subtitleUppercase = false,
  wordmarkClassName,
  className,
}: CoinsightLogoProps) {
  const textColor =
    theme === "light"
      ? "text-[#0F172A]"
      : theme === "dark"
        ? "text-[#F4F5FA]"
        : "text-foreground";
  const accentColor =
    theme === "light"
      ? "text-[#5B4AE2]"
      : theme === "dark"
        ? "text-[#9D8FFF]"
        : "text-primary";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <CoinsightMark size={size} theme={theme} />
      {subtitle ? (
        <span className="flex flex-col">
          <span
            className={cn(
              "font-heading font-semibold leading-none tracking-tight",
              WORDMARK_SIZE_CLASSES[size],
              textColor,
              wordmarkClassName
            )}
          >
            Coin<span className={accentColor}>sight</span>
          </span>
          <span
            className={cn(
              "mt-1 text-[10px] font-medium text-muted-foreground",
              subtitleUppercase && "uppercase tracking-wider"
            )}
          >
            {subtitle}
          </span>
        </span>
      ) : (
        <span
          className={cn(
            "font-heading font-semibold tracking-tight",
            WORDMARK_SIZE_CLASSES[size],
            textColor,
            wordmarkClassName
          )}
        >
          Coin<span className={accentColor}>sight</span>
        </span>
      )}
    </span>
  );
}
