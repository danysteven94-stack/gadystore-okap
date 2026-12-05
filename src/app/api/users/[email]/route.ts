import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/upstash";
import { verifySession, hashPassword, can, SUPER_ADMIN_EMAIL, isSuperAdmin, revokeSessions } from "@/lib/auth";
import { generateTempPassword } from "@/lib/password";
import { userOwnsBusiness } from "@/lib/shop";
import { isPlanId, isTrialPlan, trialEndIso } from "@/lib/plans";
import { reactivateAfterTrial, trialExpiredFor } from "@/lib/trial";
import { audit } from "@/lib/audit";

async function getSession(req: NextRequest) {
  const token = req.cookies.get("session")?.value;
  return token ? verifySession(token) : null;
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ email: string }> }
) {
  const session = await getSession(req);
  if (!session) return NextResponse.json({ error: "Pa otorize." }, { status: 401 });

  if (!isSuperAdmin(session.email)) {
    return NextResponse.json(
      { error: "Sèl kont prensipal la ka efase lòt administratè." },
      { status: 403 }
    );
  }

  const { email: rawEmail } = await params;
  const email = decodeURIComponent(rawEmail).trim().toLowerCase();

  if (email === SUPER_ADMIN_EMAIL) {
    return NextResponse.json(
      { error: "Ou pa ka efase kont prensipal la." },
      { status: 400 }
    );
  }

  const existing = await redis.hgetall<Record<string, unknown>>(`user:${email}`);
  if (!existing || !existing.id) {
    return NextResponse.json({ error: "Itilizatè pa jwenn." }, { status: 404 });
  }

  await redis.del(`user:${email}`);
  await redis.srem("users:all", email);
  await redis.srem("users:disabled", email);
  await audit(req, { email: session.email, role: session.role }, { action: "user.delete", target: { type: "user", label: email } });

  return NextResponse.json({ ok: true });
}

// PATCH { action: "reset_password" } — jenere yon nouvo modpas tanporè.
// Itilizatè a oblije chanje l nan pwochen koneksyon an.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ email: string }> }
) {
  const session = await getSession(req);
  if (!session) return NextResponse.json({ error: "Pa otorize." }, { status: 401 });
  if (!can(session.role, "*")) {
    return NextResponse.json({ error: "Sèl Administrateur ka reyinisyalize modpas." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const action = body.action as string;
  if (!["reset_password", "deactivate", "activate", "set_businesses", "set_plan"].includes(action)) {
    return NextResponse.json({ error: "Aksyon envalid." }, { status: 400 });
  }

  const { email: rawEmail } = await params;
  const email = decodeURIComponent(rawEmail).trim().toLowerCase();
  const isSuperCaller = isSuperAdmin(session.email);

  // Asiyen antrepriz bay yon anplwaye (jesyonè/kesye/administratè limite) ou menm ou te kreye.
  // Ou pa ka bay aksè a yon antrepriz ki pa pa ou, ni asiyen yon lòt administratè.
  if (action === "set_businesses") {
    const ids: unknown = body.businessIds;
    if (!Array.isArray(ids) || ids.length > 50 || ids.some((x) => typeof x !== "string")) {
      return NextResponse.json({ error: "Lis antrepriz envalid." }, { status: 400 });
    }
    const target = await redis.hgetall<Record<string, unknown>>(`user:${email}`);
    if (!target || !target.id || String(target.createdBy ?? "").toLowerCase() !== session.email.toLowerCase()) {
      return NextResponse.json({ error: "Itilizatè pa jwenn." }, { status: 404 });
    }
    if (target.role === "admin" || email === SUPER_ADMIN_EMAIL) {
      return NextResponse.json({ error: "Asiyasyon antrepriz fèt sèlman pou jesyonè, kesye ak administratè limite." }, { status: 400 });
    }
    const unique = [...new Set(ids as string[])];
    for (const id of unique) {
      if (!(await userOwnsBusiness(session.email, id))) {
        return NextResponse.json({ error: "Aksè refize." }, { status: 403 });
      }
    }
    await redis.hset(`user:${email}`, { businessIds: JSON.stringify(unique) });
    await audit(req, { email: session.email, role: session.role }, { action: "user.set_businesses", target: { type: "user", label: email }, meta: { businessIds: unique } });
    return NextResponse.json({ ok: true, businessIds: unique });
  }

  // Chanje plan: SÈL kont prensipal la. Antrepriz ki deja kreye yo pa efase; sèlman nouvo kreyasyon ak boutik piblik la swiv plan an.
  if (action === "set_plan") {
    if (!isSuperCaller) {
      return NextResponse.json({ error: "Sèl kont prensipal la ka chanje plan yon kont." }, { status: 403 });
    }
    if (email === SUPER_ADMIN_EMAIL) {
      return NextResponse.json({ error: "Kont prensipal la gen tout aksè." }, { status: 400 });
    }
    if (!isPlanId(body.plan)) return NextResponse.json({ error: "Plan envalid." }, { status: 400 });
    const target = await redis.hgetall<Record<string, unknown>>(`user:${email}`);
    if (!target || !target.id) return NextResponse.json({ error: "Itilizatè pa jwenn." }, { status: 404 });
    if (target.role !== "admin") {
      return NextResponse.json({ error: "Plan an fikse sou kont pwopriyetè a (admin). Anplwaye yo swiv li." }, { status: 400 });
    }
    await redis.hset(`user:${email}`, { plan: body.plan });
    // Plan esè: (re)kòmanse 15 jou. Nenpòt lòt plan: retire dat fen esè a.
    if (isTrialPlan(body.plan)) await redis.hset(`user:${email}`, { trialEndsAt: trialEndIso() });
    else await redis.hdel(`user:${email}`, "trialEndsAt");
    // Chanje plan reaktive kont (ak anplwaye yo) ki te dezaktive paske esè a te fini.
    const reactivated = await reactivateAfterTrial(email);
    await audit(req, { email: session.email, role: session.role }, { action: "user.set_plan", target: { type: "user", label: email }, meta: { plan: body.plan, reactivated: reactivated.length } });
    return NextResponse.json({ ok: true, plan: body.plan, reactivated });
  }

  // Dezaktive / reaktive: SÈL kont prensipal la gen dwa sa a.
  if (action === "deactivate" || action === "activate") {
    if (!isSuperCaller) {
      return NextResponse.json({ error: "Sèl kont prensipal la ka dezaktive oswa reaktive yon kont." }, { status: 403 });
    }
    if (email === SUPER_ADMIN_EMAIL) {
      return NextResponse.json({ error: "Ou pa ka dezaktive kont prensipal la." }, { status: 400 });
    }
    const user = await redis.hgetall<Record<string, unknown>>(`user:${email}`);
    if (!user || !user.id) {
      return NextResponse.json({ error: "Itilizatè pa jwenn." }, { status: 404 });
    }
    if (action === "activate" && (await trialExpiredFor(email))) {
      return NextResponse.json({ error: "Esè gratis kont sa a fini. Chanje plan li an (lis plan an) pou reaktive l." }, { status: 400 });
    }
    if (action === "deactivate") {
      await redis.sadd("users:disabled", email);
      await redis.hset(`user:${email}`, { disabled: true, disabledAt: new Date().toISOString() });
    } else {
      await redis.srem("users:disabled", email);
      await redis.hset(`user:${email}`, { disabled: false });
      await redis.hdel(`user:${email}`, "disabledReason");
    }
    await audit(req, { email: session.email, role: session.role }, { action: action === "deactivate" ? "user.deactivate" : "user.activate", target: { type: "user", label: email } });
    return NextResponse.json({ ok: true, disabled: action === "deactivate" });
  }

  if (email === SUPER_ADMIN_EMAIL) {
    return NextResponse.json({ error: "Kont prensipal la pa ka reyinisyalize isit la." }, { status: 403 });
  }

  const target = await redis.hgetall<Record<string, unknown>>(`user:${email}`);
  if (!target || !target.id) {
    return NextResponse.json({ error: "Itilizatè pa jwenn." }, { status: 404 });
  }
  // Lòt administratè yo ka jere SÈLMAN kont yo menm yo te kreye. Pou tout
  // lòt kont, reponn menm jan ak "pa egziste" pou pa revele yo.
  if (!isSuperCaller && String(target.createdBy ?? "").toLowerCase() !== session.email.toLowerCase()) {
    return NextResponse.json({ error: "Itilizatè pa jwenn." }, { status: 404 });
  }
  if (target.role === "admin" && !isSuperCaller) {
    return NextResponse.json(
      { error: "Sèl kont prensipal la ka reyinisyalize modpas yon lòt administratè." },
      { status: 403 }
    );
  }

  const temporaryPassword = generateTempPassword();
  await redis.hset(`user:${email}`, {
    passwordHash: await hashPassword(temporaryPassword),
    mustChangePassword: true,
  });
  // Sesyon ki egziste yo (ex. si kont lan te konpwomèt) invalid imedyatman.
  await revokeSessions(email);
  await audit(req, { email: session.email, role: session.role }, { action: "user.reset_password", target: { type: "user", label: email } });

  return NextResponse.json({ ok: true, temporaryPassword });
}
