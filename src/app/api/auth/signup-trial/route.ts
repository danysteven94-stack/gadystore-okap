import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, signSession } from "@/lib/auth";
import { rateLimit } from "@/lib/shop";
import { audit } from "@/lib/audit";
import { mailConfigured, sendSecurityMail } from "@/lib/mailer";
import { signupTrial } from "@/lib/trial-signup";

const schema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  phone: z.string().trim().min(6).max(30),
  password: z.string().min(1).max(100),
  code: z.string().trim().regex(/^\d{6}$/).optional(),
});

// Enskripsyon piblik pou esè gratis la. Pa bezwen sesyon.
export async function POST(req: NextRequest) {
  try {
    if (!(await rateLimit(req, "signup-trial", 15, 3600))) {
      return NextResponse.json({ error: "Twòp eseye. Tann yon ti moman epi eseye ankò." }, { status: 429 });
    }
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Ranpli tout chan yo kòrèkteman (non, imèl, telefòn, modpas)." }, { status: 400 });
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const result = await signupTrial(parsed.data, {
      ip,
      mailEnabled: mailConfigured(),
      sendMail: sendSecurityMail,
      hashPassword,
    });

    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    if (result.needsCode) return NextResponse.json({ ok: true, needsCode: true });

    const { user } = result;
    const token = await signSession({ userId: user.id, email: user.email, role: user.role, businessIds: user.businessIds });
    const res = NextResponse.json({ ok: true, loggedIn: true });
    res.cookies.set("session", token, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });
    await audit(req, { email: user.email, role: user.role }, {
      action: "user.create",
      target: { type: "user", label: user.email },
      meta: { role: "admin", plan: "trial", source: "self_signup" },
    });
    return res;
  } catch (err) {
    console.error("signup-trial error", err);
    return NextResponse.json({ error: "Erè sèvè. Eseye ankò." }, { status: 500 });
  }
}
