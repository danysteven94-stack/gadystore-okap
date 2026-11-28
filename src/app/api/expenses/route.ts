import { invalidateCapital } from "@/lib/capital";
import { NextRequest, NextResponse } from "next/server";
import { userOwnsBusiness } from "@/lib/shop";
import { withIdempotency } from "@/lib/idempotency";
import { z } from "zod";
import { randomUUID } from "crypto";
import { redis, hsetClean } from "@/lib/upstash";
import { verifySession } from "@/lib/auth";
import { notifyLargeExpense } from "@/lib/notifications";
import type { Expense } from "@/types";

const expenseSchema = z.object({
  createdAt: z.string().datetime().optional(), // depans fèt offline
  businessId: z.string(),
  category: z.enum([
    "salaires",
    "transport",
    "loyer",
    "electricite",
    "internet",
    "achat", // achat de produits
    "divers",
  ]),
  amount: z.number().positive(),
  note: z.string().optional(),
  source: z.enum(["cash", "bank"]).default("cash"), // kote kòb la soti
});

async function requireSession(req: NextRequest) {
  const token = req.cookies.get("session")?.value;
  return token ? verifySession(token) : null;
}

export async function GET(req: NextRequest) {
  const session = await requireSession(req);
  if (!session) return NextResponse.json({ error: "Pa otorize." }, { status: 401 });

  const businessId = req.nextUrl.searchParams.get("businessId");
  if (businessId && !(await userOwnsBusiness(session.email, businessId))) {
    return NextResponse.json({ error: "Aksè refize." }, { status: 403 });
  }
  const date = req.nextUrl.searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
  if (!businessId) {
    return NextResponse.json({ error: "businessId obligatwa." }, { status: 400 });
  }

  const ids = await redis.lrange(`business:${businessId}:expenses:${date}`, 0, -1);
  const expenses = ids.length
    ? await Promise.all(ids.map((id) => redis.hgetall<Expense>(`expense:${id}`)))
    : [];

  const total = expenses.reduce((sum, e) => sum + Number(e?.amount ?? 0), 0);

  return NextResponse.json({ expenses, total });
}

async function postHandler(req: NextRequest) {
  const session = await requireSession(req);
  if (!session) return NextResponse.json({ error: "Pa otorize." }, { status: 401 });

  const body = await req.json();
  const parsed = expenseSchema.safeParse(body);
  if (parsed.success && !(await userOwnsBusiness(session.email, parsed.data.businessId))) {
    return NextResponse.json({ error: "Aksè refize." }, { status: 403 });
  }
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const expense: Expense = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    ...parsed.data,
  };

  await hsetClean(`expense:${expense.id}`, expense as unknown as Record<string, unknown>);
  const day = expense.createdAt.slice(0, 10);
  await redis.lpush(`business:${expense.businessId}:expenses:${day}`, expense.id);
  await notifyLargeExpense(expense.businessId, expense.amount);
  await invalidateCapital(expense.businessId); // kes/labank ajou touswit

  return NextResponse.json({ expense }, { status: 201 });
}

export const POST = withIdempotency("expenses", postHandler);
