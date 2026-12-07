export type MemberTier = "ROOKIE" | "PRO" | "LEGEND";

export interface TierSpec {
  id: MemberTier;
  label: string;
  minSessions: number;
  requirementLabel: string;
  rewardMinutesPer10: number;
  rewardHoursLabel: string;
  topUpBonusMinutes: number;
  summaryPerk: string;
}

export const MEMBER_TIERS: readonly TierSpec[] = [
  {
    id: "ROOKIE",
    label: "ROOKIE",
    minSessions: 0,
    requirementLabel: "0–9 sesi",
    rewardMinutesPer10: 60,
    rewardHoursLabel: "1 jam",
    topUpBonusMinutes: 0,
    summaryPerk: "Sesi ke-10: +60 mnt & naik PRO",
  },
  {
    id: "PRO",
    label: "PRO",
    minSessions: 10,
    requirementLabel: "10–19 sesi",
    rewardMinutesPer10: 90,
    rewardHoursLabel: "1,5 jam",
    topUpBonusMinutes: 15,
    summaryPerk: "Sesi ke-20: +90 mnt & +15 mnt/top-up",
  },
  {
    id: "LEGEND",
    label: "LEGEND",
    minSessions: 20,
    requirementLabel: "20+ sesi",
    rewardMinutesPer10: 120,
    rewardHoursLabel: "2 jam",
    topUpBonusMinutes: 30,
    summaryPerk: "Tiap 10 sesi: +120 mnt & +30 mnt/top-up",
  },
] as const;

export function getTierSpecForSessions(completedCount: number): TierSpec {
  if (completedCount >= 20) return MEMBER_TIERS[2];
  if (completedCount >= 10) return MEMBER_TIERS[1];
  return MEMBER_TIERS[0];
}

/**
 * Menghitung reward yang cair tepat saat pelanggan menyelesaikan kelipatan 10 sesi
 * berdasarkan tier dari siklus yang baru saja diselesaikan (sebelum promosi tier).
 */
export function getCycleCompletionReward(completedCount: number): {
  completedTier: MemberTier;
  rewardMinutes: number;
  promotedTo: MemberTier | null;
} | null {
  const safeCount = Math.floor(completedCount);
  if (safeCount <= 0 || safeCount % 10 !== 0) return null;

  if (safeCount === 10) {
    return { completedTier: "ROOKIE", rewardMinutes: 60, promotedTo: "PRO" };
  }
  if (safeCount === 20) {
    return { completedTier: "PRO", rewardMinutes: 90, promotedTo: "LEGEND" };
  }
  return { completedTier: "LEGEND", rewardMinutes: 120, promotedTo: null };
}

export function getLoyaltySummary(completedCount: number) {
  const safeCount = Math.max(0, Math.floor(completedCount));
  const current = getTierSpecForSessions(safeCount);
  const nextSpec =
    current.id === "ROOKIE" ? MEMBER_TIERS[1] : current.id === "PRO" ? MEMBER_TIERS[2] : null;
  const progressInCycle = safeCount % 10;

  return {
    completedCount: safeCount,
    tier: current.id,
    tierSpec: current,
    nextTier: nextSpec?.id ?? null,
    nextTierTarget: nextSpec?.minSessions ?? current.minSessions,
    sessionsToNextTier: nextSpec ? Math.max(0, nextSpec.minSessions - safeCount) : 0,
    progressInCycle,
    remainingForFreeHour: 10 - progressInCycle,
    rewardMinutesPer10: current.rewardMinutesPer10,
    rewardHoursLabel: current.rewardHoursLabel,
    topUpBonusMinutes: current.topUpBonusMinutes,
  };
}
