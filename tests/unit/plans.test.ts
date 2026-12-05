import { describe, expect, it } from "vitest";
import { PLANS, PLAN_IDS, PAID_PLAN_IDS, TRIAL_DAYS, businessLimitMessage, isPlanId, isTrialExpired, trialEndIso, whatsappReactivateUrl } from "@/lib/plans";

describe("plans", () => {
  it("isPlanId valide sèlman plan ki egziste", () => {
    for (const id of PLAN_IDS) expect(isPlanId(id)).toBe(true);
    for (const v of ["", "pro", "FULL", null, undefined, 1, {}]) expect(isPlanId(v)).toBe(false);
  });
  it("règ biznis yo", () => {
    expect(PLANS.full.maxBusinesses).toBeNull();
    expect(PLANS.full.publicShop).toBe(true);
    expect(PLANS.solo_shop).toMatchObject({ maxBusinesses: 1, publicShop: true });
    expect(PLANS.duo).toMatchObject({ maxBusinesses: 2, publicShop: false });
  });
  it("chak plan gen id ki koresponn ak kle li", () => {
    for (const [k, v] of Object.entries(PLANS)) expect(v.id).toBe(k);
  });
  it("mesaj limit la mansyone nimewo a", () => {
    expect(businessLimitMessage(2)).toContain("2");
  });

  describe("plan esè gratis", () => {
    it("gen menm limit ak plan 2500 HTG la", () => {
      expect(PLANS.trial.maxBusinesses).toBe(PLANS.solo_shop.maxBusinesses);
      expect(PLANS.trial.publicShop).toBe(PLANS.solo_shop.publicShop);
      expect(PLANS.trial).toMatchObject({ priceHtg: 0, trialDays: 15 });
      expect(TRIAL_DAYS).toBe(15);
    });
    it("pa nan plan peye yo (pa ofri l pou reaktive)", () => {
      expect(PAID_PLAN_IDS).not.toContain("trial");
      expect(PAID_PLAN_IDS).toEqual(expect.arrayContaining(["full", "solo_shop", "duo"]));
    });
    it("trialEndIso = 15 jou apre", () => {
      const from = new Date("2026-12-01T10:00:00.000Z");
      expect(trialEndIso(from)).toBe("2026-12-16T10:00:00.000Z");
    });
    it("isTrialExpired", () => {
      const now = new Date("2026-12-16T10:00:00.000Z").getTime();
      expect(isTrialExpired("2026-12-16T09:59:59.000Z", now)).toBe(true);
      expect(isTrialExpired("2026-12-16T10:00:01.000Z", now)).toBe(false);
      for (const v of [undefined, null, "", "pa-dat"]) expect(isTrialExpired(v, now)).toBe(false);
    });
    it("lyen reaktivasyon an mansyone plan an", () => {
      expect(decodeURIComponent(whatsappReactivateUrl("solo_shop", { email: "a@x.com" }))).toContain("2500 HTG");
    });
  });
});
