// Plan esè gratis: dezaktivasyon otomatik apre TRIAL_DAYS jou, epi reaktivasyon lè kont prensipal la chanje plan an.
// Modil sa a itilize sèlman Redis + plans.ts (pa gen bcrypt), kidonk li konpatib ak Edge (verifySession).
import { redis } from "@/lib/upstash";
import { isPlanId, isTrialExpired } from "@/lib/plans";

const SUPER_ADMIN = (process.env.SUPER_ADMIN_EMAIL || "danystevenj@gmail.com").toLowerCase();

/**
 * Eske esè gratis la fini pou kont sa a? Swiv menm chèn ak getUserPlan:
 * kont ki gen pwòp `plan` la, sinon pwopriyetè ki kreye l la (anplwaye yo swiv pwopriyetè a).
 */
export async function trialExpiredFor(email: string, depth = 0): Promise<boolean> {
  const e = (email ?? "").trim().toLowerCase();
  if (!e || e === SUPER_ADMIN || depth > 4) return false;
  const rec = await redis.hmget<Record<string, unknown>>(`user:${e}`, "plan", "trialEndsAt", "createdBy");
  if (!rec) return false;
  if (isPlanId(rec.plan)) return rec.plan === "trial" && isTrialExpired(rec.trialEndsAt);
  const creator = rec.createdBy ? String(rec.createdBy).toLowerCase() : "";
  if (creator && creator !== e) return trialExpiredFor(creator, depth + 1);
  return false;
}

async function employeesOf(owner: string): Promise<string[]> {
  const emails = await redis.smembers("users:all");
  const others = emails.filter((x) => x.toLowerCase() !== owner);
  if (others.length === 0) return [];
  const pipe = redis.pipeline();
  for (const x of others) pipe.hget(`user:${x}`, "createdBy");
  const creators = (await pipe.exec()) as (string | null)[];
  return others.filter((_, i) => String(creators[i] ?? "").toLowerCase() === owner);
}

/** Dezaktive pwopriyetè esè a AK anplwaye li yo (yo pa ka travay ankò si pwopriyetè a pa gen aksè). */
export async function expireTrialAccount(owner: string): Promise<string[]> {
  const o = owner.trim().toLowerCase();
  const targets = [o, ...(await employeesOf(o))];
  const at = new Date().toISOString();
  for (const email of targets) {
    await redis.sadd("users:disabled", email);
    await redis.hset(`user:${email}`, { disabled: true, disabledAt: at, disabledReason: "trial" });
  }
  return targets;
}

/** Reaktive kont ki te dezaktive PA esè a sèlman (pa sa kont prensipal la te dezaktive alamen). */
export async function reactivateAfterTrial(owner: string): Promise<string[]> {
  const o = owner.trim().toLowerCase();
  const targets = [o, ...(await employeesOf(o))];
  const back: string[] = [];
  for (const email of targets) {
    const reason = await redis.hget<string>(`user:${email}`, "disabledReason");
    if (reason !== "trial") continue;
    await redis.srem("users:disabled", email);
    await redis.hset(`user:${email}`, { disabled: false });
    await redis.hdel(`user:${email}`, "disabledReason", "disabledAt");
    back.push(email);
  }
  return back;
}

/** Pase sou tout kont esè yo epi dezaktive sa ki ekspire (kron chak jou). */
export async function expireAllTrials(now: number = Date.now()): Promise<string[]> {
  const emails = await redis.smembers("users:all");
  if (emails.length === 0) return [];
  const pipe = redis.pipeline();
  for (const x of emails) pipe.hmget(`user:${x}`, "plan", "trialEndsAt", "disabledReason");
  const rows = (await pipe.exec()) as (Record<string, unknown> | null)[];
  const expired: string[] = [];
  for (let i = 0; i < emails.length; i++) {
    const r = rows[i];
    if (!r || r.plan !== "trial" || r.disabledReason === "trial") continue;
    if (!isTrialExpired(r.trialEndsAt, now)) continue;
    await expireTrialAccount(emails[i]);
    expired.push(emails[i].toLowerCase());
  }
  return expired;
}
