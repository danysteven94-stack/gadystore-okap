/** Plan yo (sèlman done, san Redis — ka itilize sou kliyan an tou). */
export type PlanId = "full" | "solo_shop" | "duo" | "trial";

export interface PlanInfo {
  id: PlanId;
  label: string;
  description: string;
  maxBusinesses: number | null; // null = san limit
  publicShop: boolean;
  priceHtg: number; // pri pou kliyan an (HTG)
  trialDays?: number; // si defini: plan esè — kont lan dezaktive otomatikman apre kantite jou sa a
}

/** Limit plan 2500 HTG la. Plan esè gratis la pran EGZAKTEMAN menm limit yo (yon sèl sous verite). */
const SOLO_SHOP_LIMITS = { maxBusinesses: 1, publicShop: true } as const;

/** Kantite jou plan esè gratis la dire. */
export const TRIAL_DAYS = 15;

export const PLANS: Record<PlanId, PlanInfo> = {
  full: {
    id: "full",
    label: "Full package",
    description: "Tout fonksyon yo: antrepriz san limit + boutik piblik",
    maxBusinesses: null,
    publicShop: true,
    priceHtg: 3750,
  },
  solo_shop: {
    id: "solo_shop",
    label: "1 antrepriz + boutik piblik",
    description: "1 antrepriz, ak boutik piblik",
    ...SOLO_SHOP_LIMITS,
    priceHtg: 2500,
  },
  duo: {
    id: "duo",
    label: "2 antrepriz (san boutik piblik)",
    description: "Jiska 2 antrepriz, pa gen boutik piblik",
    maxBusinesses: 2,
    publicShop: false,
    priceHtg: 2000,
  },
  trial: {
    id: "trial",
    label: "Esè gratis (15 jou)",
    description: "Menm bagay ak plan 2500 HTG a (1 antrepriz + boutik piblik), gratis pandan 15 jou",
    ...SOLO_SHOP_LIMITS,
    priceHtg: 0,
    trialDays: TRIAL_DAYS,
  },
};

export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

/** Plan peye yo (san esè a) — sa yo ki ofri lè esè a fini pou reaktive kont lan. */
export const PAID_PLAN_IDS = PLAN_IDS.filter((id) => PLANS[id].priceHtg > 0 && !PLANS[id].trialDays);

export function isTrialPlan(id: PlanId): boolean {
  return !!PLANS[id].trialDays;
}

/** Dat (ISO) esè a fini, a pati de yon dat kòmansman. */
export function trialEndIso(from: Date = new Date(), days: number = TRIAL_DAYS): string {
  return new Date(from.getTime() + days * 86_400_000).toISOString();
}

/** Eske yon dat fen esè pase deja? (valè vid/envalid = pa gen limit, pa ekspire) */
export function isTrialExpired(trialEndsAt: unknown, now: number = Date.now()): boolean {
  if (trialEndsAt === undefined || trialEndsAt === null || trialEndsAt === "") return false;
  const t = new Date(String(trialEndsAt)).getTime();
  return !isNaN(t) && t <= now;
}

export function isPlanId(v: unknown): v is PlanId {
  return typeof v === "string" && (PLAN_IDS as string[]).includes(v);
}

export const NO_SHOP_MESSAGE = "Plan ou a pa gen boutik piblik. Kontakte administratè a pou chanje plan ou.";
export const businessLimitMessage = (max: number) =>
  `Plan ou a pèmèt sèlman ${max} antrepriz. Kontakte administratè a pou chanje plan ou.`;

/** WhatsApp kont prensipal la (endikatif peyi 509 + nimewo a), pou moun ki poko gen kont. */
export const SALES_WHATSAPP = "50937032512";

/** Lyen WhatsApp ki voye dirèkteman bay kont prensipal la ak plan, non ak imèl moun nan. */
export function whatsappPlanUrl(planId?: PlanId, contact?: { name?: string; email?: string }): string {
  const who = [
    contact?.name?.trim() ? `Non: ${contact.name.trim()}` : "",
    contact?.email?.trim() ? `Imèl: ${contact.email.trim()}` : "",
  ].filter(Boolean).join("\n");
  const text =
    (planId
      ? `Bonjou, mwen vle yon kont sou PlatfòmNou. Plan mwen chwazi a: ${PLANS[planId].label} (${PLANS[planId].priceHtg ? `${PLANS[planId].priceHtg} HTG` : "gratis"}).`
      : `Bonjou, mwen vle yon kont sou PlatfòmNou. Ki plan ou genyen?\n` +
        PLAN_IDS.map((id) => `- ${PLANS[id].label}: ${PLANS[id].priceHtg ? `${PLANS[id].priceHtg} HTG` : "gratis"}`).join("\n")) +
    (who ? `\n${who}` : "");
  return `https://wa.me/${SALES_WHATSAPP}?text=${encodeURIComponent(text)}`;
}

/** Lyen WhatsApp pou reaktive yon kont ki te fini esè a: moun nan di ki plan li chwazi. */
export function whatsappReactivateUrl(planId: PlanId, contact?: { name?: string; email?: string }): string {
  const who = contact?.email?.trim() ? `\nImèl kont mwen: ${contact.email.trim()}` : "";
  const text = `Bonjou, esè gratis mwen an sou PlatfòmNou fini. Mwen vle reaktive kont mwen ak plan: ${PLANS[planId].label} (${PLANS[planId].priceHtg} HTG).${who}`;
  return `https://wa.me/${SALES_WHATSAPP}?text=${encodeURIComponent(text)}`;
}
