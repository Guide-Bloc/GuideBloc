"use client";

import { Compass, Navigation, Map, Award, Crown } from "lucide-react";
import { getGuideRankInfo, type GuideRankId } from "@/lib/gamification";

export function RankIcon({
  rankId,
  className = "w-3.5 h-3.5",
}: {
  rankId: GuideRankId;
  className?: string;
}) {
  switch (rankId) {
    case "grandmaster":
      return <Crown className={className} />;
    case "expedition-pro":
      return <Award className={className} />;
    case "navigator":
      return <Navigation className={className} />;
    case "trailblazer":
      return <Map className={className} />;
    case "pathfinder":
    default:
      return <Compass className={className} />;
  }
}

export default function RankBadge({
  level,
  xp,
  showLevel = true,
  size = "sm",
}: {
  level?: number | null;
  xp?: number | null;
  showLevel?: boolean;
  size?: "sm" | "md";
}) {
  const info = getGuideRankInfo(level, xp);
  const sizeClasses =
    size === "md" ? "px-3.5 py-1.5 text-xs gap-1.5" : "px-3 py-1 text-xs gap-1.5";

  return (
    <span
      className={`inline-flex items-center rounded-full font-bold border shadow-xs ${sizeClasses} ${info.currentRank.badgeClass}`}
      title={`${info.currentRank.name} Rank • ${info.xp.toLocaleString()} XP (${info.currentRank.perkLabel})`}
    >
      <RankIcon rankId={info.currentRank.id} className={`w-3.5 h-3.5 ${info.currentRank.iconClass}`} />
      <span>{info.currentRank.name}</span>
      {showLevel && (
        <span className="opacity-80 font-extrabold">· Lvl {info.level}</span>
      )}
    </span>
  );
}
