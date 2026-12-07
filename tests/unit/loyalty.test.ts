import { describe, expect, it } from "vitest";
import { getCycleCompletionReward, getLoyaltySummary } from "@/lib/loyalty";

describe("loyalty tier rules (10-session aligned cycles)", () => {
  it("keeps member in ROOKIE for 0-9 sessions and awards +60m + PRO promotion at session 10", () => {
    const atOne = getLoyaltySummary(1);
    expect(atOne.tier).toBe("ROOKIE");
    expect(atOne.nextTier).toBe("PRO");
    expect(atOne.sessionsToNextTier).toBe(9);
    expect(atOne.rewardMinutesPer10).toBe(60);
    expect(atOne.topUpBonusMinutes).toBe(0);

    expect(getCycleCompletionReward(9)).toBeNull();
    expect(getCycleCompletionReward(10)).toEqual({
      completedTier: "ROOKIE",
      rewardMinutes: 60,
      promotedTo: "PRO",
    });
  });

  it("places member in PRO for 10-19 sessions with +15m top-up bonus and awards +90m + LEGEND promotion at session 20", () => {
    const atTen = getLoyaltySummary(10);
    expect(atTen.tier).toBe("PRO");
    expect(atTen.nextTier).toBe("LEGEND");
    expect(atTen.sessionsToNextTier).toBe(10);
    expect(atTen.rewardMinutesPer10).toBe(90);
    expect(atTen.topUpBonusMinutes).toBe(15);

    expect(getCycleCompletionReward(20)).toEqual({
      completedTier: "PRO",
      rewardMinutes: 90,
      promotedTo: "LEGEND",
    });
  });

  it("places member in LEGEND for 20+ sessions with +30m top-up bonus and +120m every 10 sessions thereafter", () => {
    const atTwenty = getLoyaltySummary(20);
    expect(atTwenty.tier).toBe("LEGEND");
    expect(atTwenty.nextTier).toBeNull();
    expect(atTwenty.sessionsToNextTier).toBe(0);
    expect(atTwenty.rewardMinutesPer10).toBe(120);
    expect(atTwenty.topUpBonusMinutes).toBe(30);

    expect(getCycleCompletionReward(30)).toEqual({
      completedTier: "LEGEND",
      rewardMinutes: 120,
      promotedTo: null,
    });
  });
});
