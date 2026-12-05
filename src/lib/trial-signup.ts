// Enskripsyon lib pou esè gratis la: moun nan kreye kont li poukont li (san WhatsApp).
// Pwoteksyon kont abi: (1) kòd verifikasyon pa imèl (si imèl konfigire), (2) yon sèl esè
// pou chak imèl (kanonik) ak chak nimewo telefòn, (3) limit pa IP, (4) pa ka pran imèl kont prensipal la.
import { randomUUID } from "crypto";
import { redis } from "@/lib/upstash";
import { isSuperAdmin } from "@/lib/session";
import { trialEndIso } from "@/lib/plans";
import { canonicalEmail, codesMatch, hashCode, makeCode, normalizePhone, passwordProblem } from "@/lib/signup-utils";

export interface SignupInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  code?: string;
}

export interface SignupDeps {
  ip: string;
  mailEnabled: boolean;
  sendMail: (opts: { to: string; subject: string; text: string }) => Promise<void>;
  hashPassword: (pw: string) => Promise<string>;
}

export type SignupResult =
  | { ok: true; needsCode: true }
  | { ok: true; needsCode?: false; user: { id: string; email: string; role: "admin"; businessIds: string[] } }
  | { ok: false; status: number; error: string };

const CODE_TTL = 15 * 60;
const MAX_CODE_ATTEMPTS = 5;
const MAX_ACCOUNTS_PER_IP_PER_DAY = 3;

const fail = (status: number, error: string): SignupResult => ({ ok: false, status, error });

interface Pending {
  fullName: string;
  phone: string;
  passwordHash: string;
  codeHash: string;
}

export async function signupTrial(input: SignupInput, deps: SignupDeps): Promise<SignupResult> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const phone = normalizePhone(input.phone);
  if (fullName.length < 2 || fullName.length > 80) return fail(400, "Antre non konplè ou.");
  if (!phone) return fail(400, "Antre yon nimewo telefòn valid (egzanp: 3712 3456).");
  const pwProblem = passwordProblem(input.password);
  if (pwProblem) return fail(400, pwProblem);

  // Imèl kont prensipal la pa janm ka enskri (sinon moun nan t ap vin kont prensipal la).
  if (isSuperAdmin(email)) return fail(409, "Yon kont deja egziste ak imèl sa a.");

  const ipKey = `rl:trial-created:${deps.ip}`;
  const createdToday = Number((await redis.get<number | string>(ipKey)) ?? 0);
  if (createdToday >= MAX_ACCOUNTS_PER_IP_PER_DAY) {
    return fail(429, "Twòp kont kreye depi koneksyon sa a. Eseye ankò demen oswa kontakte nou.");
  }

  const existing = await redis.hgetall<Record<string, unknown>>(`user:${email}`);
  if (existing && existing.id) return fail(409, "Yon kont deja egziste ak imèl sa a. Konekte ou.");
  if (await redis.get(`trial:mail:${canonicalEmail(email)}`)) {
    return fail(409, "Yon esè gratis deja itilize ak imèl sa a.");
  }
  if (await redis.get(`trial:phone:${phone}`)) {
    return fail(409, "Yon esè gratis deja itilize ak nimewo telefòn sa a.");
  }

  let passwordHash: string;
  let finalName = fullName;
  let finalPhone = phone;

  if (deps.mailEnabled) {
    const pendingKey = `signup:pending:${email}`;
    if (!input.code) {
      // Etap 1: voye kòd verifikasyon an.
      const sendKey = `rl:signup-code:${email}`;
      const sends = await redis.incr(sendKey);
      if (sends === 1) await redis.expire(sendKey, 900);
      if (sends > 3) return fail(429, "Twòp kòd voye. Tann 15 minit epi eseye ankò.");
      const code = makeCode();
      const pending: Pending = {
        fullName,
        phone,
        passwordHash: await deps.hashPassword(input.password),
        codeHash: hashCode(email, code),
      };
      await redis.set(pendingKey, JSON.stringify(pending), { ex: CODE_TTL });
      await redis.del(`signup:attempts:${email}`);
      try {
        await deps.sendMail({
          to: email,
          subject: "Kòd verifikasyon PlatfòmNou",
          text: `Kòd verifikasyon ou a: ${code}\n\nLi valab 15 minit. Si se pa ou ki mande l, inyore imèl sa a.`,
        });
      } catch (e) {
        await redis.del(pendingKey);
        console.error("signup mail failed", e);
        return fail(502, "Nou pa t ka voye imèl la. Verifye imèl ou a epi eseye ankò.");
      }
      return { ok: true, needsCode: true };
    }

    // Etap 2: verifye kòd la. Done yo soti nan etap 1 la (pa nan kò demann sa a) pou pa ka chanje yo apre verifikasyon.
    const raw = await redis.get<string | Pending>(pendingKey);
    const pending: Pending | null = raw ? (typeof raw === "string" ? JSON.parse(raw) : raw) : null;
    if (!pending) return fail(400, "Kòd la ekspire. Rekòmanse enskripsyon an.");
    const attKey = `signup:attempts:${email}`;
    const attempts = await redis.incr(attKey);
    if (attempts === 1) await redis.expire(attKey, CODE_TTL);
    if (attempts > MAX_CODE_ATTEMPTS) {
      await redis.del(pendingKey);
      return fail(429, "Twòp eseye. Rekòmanse enskripsyon an pou resevwa yon nouvo kòd.");
    }
    if (!codesMatch(hashCode(email, input.code.trim()), pending.codeHash)) {
      return fail(400, "Kòd la pa kòrèk.");
    }
    passwordHash = pending.passwordHash;
    finalName = pending.fullName;
    finalPhone = pending.phone;
    await redis.del(pendingKey, attKey);
  } else {
    passwordHash = await deps.hashPassword(input.password);
  }

  // Reklame imèl la ak telefòn nan atomikman (pwoteje kont double-klik / demann paralèl).
  const mailClaimed = await redis.set(`trial:mail:${canonicalEmail(email)}`, email, { nx: true });
  if (!mailClaimed) return fail(409, "Yon esè gratis deja itilize ak imèl sa a.");
  const phoneClaimed = await redis.set(`trial:phone:${finalPhone}`, email, { nx: true });
  if (!phoneClaimed) {
    await redis.del(`trial:mail:${canonicalEmail(email)}`);
    return fail(409, "Yon esè gratis deja itilize ak nimewo telefòn sa a.");
  }

  const user = {
    id: randomUUID(),
    email,
    fullName: finalName,
    phone: finalPhone,
    passwordHash,
    mustChangePassword: false,
    createdBy: "",
    role: "admin" as const,
    plan: "trial",
    trialEndsAt: trialEndIso(),
    signupSource: "self",
    businessIds: JSON.stringify([]),
    createdAt: new Date().toISOString(),
  };
  await redis.hset(`user:${email}`, user);
  await redis.sadd("users:all", email);
  const n = await redis.incr(ipKey);
  if (n === 1) await redis.expire(ipKey, 86400);

  return { ok: true, user: { id: user.id, email, role: "admin", businessIds: [] } };
}
