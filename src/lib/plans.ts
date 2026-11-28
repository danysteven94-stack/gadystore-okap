/** Plan yo (sèlman done, san Redis — ka itilize sou kliyan an tou). */
export type PlanId = "full" | "solo_shop" | "duo";

export interface PlanInfo {
  id: PlanId;
  label: string;
  description: string;
  maxBusinesses: number | null; // null = san limit
  publicShop: boolean;
  priceHtg: number; // pri pou kliyan an (HTG)
}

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
    maxBusinesses: 1,
    publicShop: true,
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
};

export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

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
      ? `Bonjou, mwen vle yon kont sou PlatfòmNou. Plan mwen chwazi a: ${PLANS[planId].label} (${PLANS[planId].priceHtg} HTG).`
      : `Bonjou, mwen vle yon kont sou PlatfòmNou. Ki plan ou genyen?\n` +
        PLAN_IDS.map((id) => `- ${PLANS[id].label}: ${PLANS[id].priceHtg} HTG`).join("\n")) +
    (who ? `\n${who}` : "");
  return `https://wa.me/${SALES_WHATSAPP}?text=${encodeURIComponent(text)}`;
}
