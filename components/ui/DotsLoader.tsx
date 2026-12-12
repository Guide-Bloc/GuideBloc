"use client";

interface DotsLoaderProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  isDark?: boolean;
}

/**
 * Global GuideBloc circular branded loader featuring a smooth spinning ring
 * with the official /assets/logo.webp icon centered inside.
 */
export default function DotsLoader({
  className = "",
  size = "md",
  isDark,
}: DotsLoaderProps) {
  const outerSize =
    size === "sm" ? "w-8 h-8" : size === "lg" ? "w-16 h-16" : "w-12 h-12";
  const ringBorder =
    size === "sm"
      ? "border-2"
      : size === "lg"
      ? "border-[3.5px]"
      : "border-[3px]";
  const logoSize =
    size === "sm" ? "w-4 h-4" : size === "lg" ? "w-8 h-8" : "w-6 h-6";

  const trackColor =
    isDark === true
      ? "border-white/15"
      : "border-blue-100 dark:border-white/15";
  const spinnerColor =
    isDark === true
      ? "border-t-white border-r-white/40"
      : "border-t-primary border-r-blue-400/50";

  return (
    <div
      className={`relative inline-flex items-center justify-center ${outerSize} ${className}`}
      role="status"
      aria-label="Loading"
    >
      {/* Spinning outer circular ring */}
      <span
        className={`absolute inset-0 rounded-full ${ringBorder} ${trackColor} ${spinnerColor} animate-spin`}
      />
      {/* Centered GuideBloc logo from /assets/logo.webp */}
      <img
        src="/assets/logo.webp"
        alt="GuideBloc"
        className={`${logoSize} object-contain animate-pulse select-none pointer-events-none`}
      />
    </div>
  );
}
