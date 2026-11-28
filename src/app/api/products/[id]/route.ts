import { invalidateCapital } from "@/lib/capital";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { redis } from "@/lib/upstash";
import { verifySession, can } from "@/lib/auth";
import { notifyLowStock } from "@/lib/notifications";
import { userOwnsBusiness } from "@/lib/shop";
import type { Product } from "@/types";
import { audit, diffFields } from "@/lib/audit";

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  buyPrice: z.number().nonnegative().optional(),
  sellPrice: z.number().nonnegative().optional(),
  stock: z.number().nonnegative().optional(),
  minStock: z.number().nonnegative().optional(),
  imageUrl: z.string().refine((v) => v.startsWith("/api/img/") || /^https?:\/\//.test(v), "URL foto pa valid").optional(),
  published: z.boolean().optional(),
  images: z.array(z.string().refine((v) => v.startsWith("/api/img/") || /^https?:\/\//.test(v), "URL foto pa valid")).max(6).optional(),
  comparePrice: z.number().nonnegative().optional(),
  brand: z.string().max(60).optional(),
  sizes: z.string().max(200).optional(),
  colors: z.string().max(200).optional(),
  featured: z.boolean().optional(),
  comingSoon: z.boolean().optional(),
  productType: z.enum(["physical", "digital", "dish"]).optional(),
  tags: z.string().max(120).optional(),
  prepMinutes: z.number().int().min(0).max(240).optional(),
  unavailable: z.boolean().optional(),
  leadDays: z.number().int().min(0).max(365).optional(),
  unit: z.string().max(20).optional(),
  description: z.string().max(500).optional(),
  barcode: z.string().optional(),
});

async function requireSession(req: NextRequest) {
  const token = req.cookies.get("session")?.value;
  return token ? verifySession(token) : null;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireSession(req);
  if (!session) return NextResponse.json({ error: "Pa otorize." }, { status: 401 });

  const { id } = await params;
  const product = await redis.hgetall<Product>(`product:${id}`);
  if (!product) return NextResponse.json({ error: "Pwodwi pa jwenn." }, { status: 404 });

  return NextResponse.json({ product });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireSession(req);
  if (!session) return NextResponse.json({ error: "Pa otorize." }, { status: 401 });
  if (!can(session.role, "products:write")) {
    return NextResponse.json({ error: "Wòl ou pa otorize pou modifye pwodwi yo." }, { status: 403 });
  }

  const { id } = await params;
  const existing = await redis.hgetall<Product>(`product:${id}`);
  if (!existing) return NextResponse.json({ error: "Pwodwi pa jwenn." }, { status: 404 });
  if (!(await userOwnsBusiness(session.email, existing.businessId))) {
    return NextResponse.json({ error: "Aksè refize." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  await redis.hset(`product:${id}`, parsed.data as Record<string, unknown>);
  await invalidateCapital(existing.businessId); // stok / pri acha ka chanje valè kapital la

  // Jounal odit: sèlman chan sansib yo (pri, stok, piblikasyon...) ak ansyen/nouvo valè yo.
  const changes = diffFields(existing as unknown as Record<string, unknown>, parsed.data as Record<string, unknown>, [
    "name", "buyPrice", "sellPrice", "comparePrice", "stock", "minStock", "published", "productType", "unavailable",
  ]);
  if (Object.keys(changes).length > 0) {
    await audit(req, { email: session.email, role: session.role }, {
      action: "product.update",
      businessId: existing.businessId,
      target: { type: "product", id, label: existing.name },
      meta: { changes },
    });
  }

  const updated = { ...existing, ...parsed.data };
  const digital = (updated as Product).productType === "digital" || (updated as Product).productType === "dish";
  if (!digital && updated.stock <= updated.minStock) {
    await notifyLowStock(existing.businessId, updated.name);
  }

  return NextResponse.json({ product: updated });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireSession(req);
  if (!session) return NextResponse.json({ error: "Pa otorize." }, { status: 401 });
  if (!can(session.role, "products:write")) {
    return NextResponse.json({ error: "Wòl ou pa otorize pou modifye pwodwi yo." }, { status: 403 });
  }

  const { id } = await params;
  const existing = await redis.hgetall<Product>(`product:${id}`);
  if (!existing) return NextResponse.json({ error: "Pwodwi pa jwenn." }, { status: 404 });
  if (!(await userOwnsBusiness(session.email, existing.businessId))) {
    return NextResponse.json({ error: "Aksè refize." }, { status: 403 });
  }

  await redis.del(`product:${id}`);
  await redis.srem(`business:${existing.businessId}:products`, id);
  await invalidateCapital(existing.businessId);
  await audit(req, { email: session.email, role: session.role }, {
    action: "product.delete",
    businessId: existing.businessId,
    target: { type: "product", id, label: existing.name },
    meta: { sellPrice: existing.sellPrice, stock: existing.stock },
  });

  return NextResponse.json({ ok: true });
}
