export type GuideRankId =
  | "pathfinder"
  | "trailblazer"
  | "navigator"
  | "expedition-pro"
  | "grandmaster";

export interface GuideRankTier {
  id: GuideRankId;
  name: string;
  minLevel: number;
  minXp: number;
  badgeClass: string;
  iconClass: string;
  emblemGradient: string;
  perkLabel: string;
}

export const GUIDE_RANKS: GuideRankTier[] = [
  {
    id: "pathfinder",
    name: "Pathfinder",
    minLevel: 1,
    minXp: 0,
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    iconClass: "text-sky-600",
    emblemGradient: "from-sky-500 to-blue-600",
    perkLabel: "Standard Listing Visibility",
  },
  {
    id: "trailblazer",
    name: "Trailblazer",
    minLevel: 2,
    minXp: 1000,
    badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200",
    iconClass: "text-cyan-600",
    emblemGradient: "from-cyan-500 to-blue-600",
    perkLabel: "+10% Search Priority",
  },
  {
    id: "navigator",
    name: "Navigator",
    minLevel: 4,
    minXp: 3000,
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    iconClass: "text-blue-600",
    emblemGradient: "from-blue-600 to-indigo-600",
    perkLabel: "+20% Search Priority",
  },
  {
    id: "expedition-pro",
    name: "Expedition Pro",
    minLevel: 7,
    minXp: 6000,
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    iconClass: "text-indigo-600",
    emblemGradient: "from-indigo-600 to-blue-700",
    perkLabel: "+35% Search Priority",
  },
  {
    id: "grandmaster",
    name: "Grandmaster",
    minLevel: 10,
    minXp: 9000,
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
    iconClass: "text-amber-600",
    emblemGradient: "from-amber-400 via-amber-500 to-blue-600",
    perkLabel: "Top Tier Search Priority",
  },
];

export interface GuideRankProgress {
  level: number;
  xp: number;
  currentRank: GuideRankTier;
  nextRank: GuideRankTier | null;
  xpInCurrentLevel: number;
  xpToNextLevel: number;
  progressPercent: number;
  xpToNextRank: number;
}

export function getGuideRankInfo(
  rawLevel?: number | null,
  rawXp?: number | null
): GuideRankProgress {
  const xp = Math.max(0, Number(rawXp) || 0);
  const derivedLevel = Math.floor(xp / 1000) + 1;
  const level = Math.max(1, Number(rawLevel) || 1, derivedLevel);

  let currentIndex = 0;
  for (let i = GUIDE_RANKS.length - 1; i >= 0; i--) {
    if (level >= GUIDE_RANKS[i].minLevel || xp >= GUIDE_RANKS[i].minXp) {
      currentIndex = i;
      break;
    }
  }

  const currentRank = GUIDE_RANKS[currentIndex];
  const nextRank =
    currentIndex < GUIDE_RANKS.length - 1 ? GUIDE_RANKS[currentIndex + 1] : null;

  const xpInCurrentLevel = xp % 1000;
  const xpToNextLevel = 1000 - xpInCurrentLevel;
  const progressPercent = Math.min(100, Math.max(0, (xpInCurrentLevel / 1000) * 100));
  const xpToNextRank = nextRank ? Math.max(0, nextRank.minXp - xp) : 0;

  return {
    level,
    xp,
    currentRank,
    nextRank,
    xpInCurrentLevel,
    xpToNextLevel,
    progressPercent,
    xpToNextRank,
  };
}
