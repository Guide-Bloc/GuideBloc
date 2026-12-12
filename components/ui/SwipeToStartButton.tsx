"use client";

import { useRef, useState } from "react";
import { ChevronRight, Loader2, Play } from "lucide-react";

interface SwipeToStartButtonProps {
  label?: string;
  loadingLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  onConfirm: () => void;
}

/**
 * Touch & mouse draggable slide-to-confirm button to prevent accidental taps
 * when starting a tour.
 */
export default function SwipeToStartButton({
  label = "Swipe to Start Tour",
  loadingLabel = "Starting Tour...",
  loading = false,
  disabled = false,
  onConfirm,
}: SwipeToStartButtonProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const [progress, setProgress] = useState(0); // 0 to 1
  const [isDragging, setIsDragging] = useState(false);

  const THUMB_SIZE = 44;
  const THRESHOLD = 0.82;

  const getMaxOffset = () => {
    if (!trackRef.current) return 200;
    return Math.max(1, trackRef.current.clientWidth - THUMB_SIZE - 8);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || loading) return;
    draggingRef.current = true;
    setIsDragging(true);
    startXRef.current = e.clientX - progress * getMaxOffset();
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || disabled || loading) return;
    const maxOffset = getMaxOffset();
    const raw = (e.clientX - startXRef.current) / maxOffset;
    setProgress(Math.max(0, Math.min(1, raw)));
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);

    if (progress >= THRESHOLD) {
      setProgress(1);
      onConfirm();
    } else {
      setProgress(0);
    }
  };

  const translatePercent = progress * 100;

  return (
    <div
      ref={trackRef}
      className={`relative w-full sm:w-72 h-[52px] rounded-full bg-emerald-50 border border-emerald-200 overflow-hidden select-none touch-none shadow-inner ${
        disabled || loading ? "opacity-75 cursor-not-allowed" : "cursor-grab active:cursor-grabbing"
      }`}
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
    >
      {/* Dynamic emerald fill following thumb */}
      <div
        className={`absolute inset-y-0 left-0 bg-emerald-500/20 ${
          isDragging ? "" : "transition-all duration-300 ease-out"
        }`}
        style={{ width: `calc(${translatePercent}% + ${THUMB_SIZE / 2}px)` }}
      />

      {/* Centered Label */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none pl-8 pr-4">
        {loading ? (
          <span className="text-xs font-bold text-emerald-700 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            {loadingLabel}
          </span>
        ) : (
          <span
            className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 flex items-center gap-1 transition-opacity"
            style={{ opacity: Math.max(0, 1 - progress * 1.4) }}
          >
            {label}
            <ChevronRight className="w-3.5 h-3.5 animate-pulse" />
            <ChevronRight className="w-3.5 h-3.5 -ml-2 animate-pulse" />
          </span>
        )}
      </div>

      {/* Draggable Thumb */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`absolute top-1 left-1 w-[44px] h-[44px] rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/30 flex items-center justify-center ${
          isDragging ? "" : "transition-transform duration-300 ease-out"
        }`}
        style={{
          transform: `translateX(${progress * getMaxOffset()}px)`,
        }}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Play className="w-4 h-4 fill-white ml-0.5" />
        )}
      </div>
    </div>
  );
}
