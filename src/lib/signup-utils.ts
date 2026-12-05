// Fonksyon pi (san Redis/Node-only) pou enskripsyon esè gratis la — fasil pou teste.
import { createHash, randomInt, timingSafeEqual } from "crypto";

/** Rete sèlman chif yo. Valid = 8 a 15 chif (ak endikatif peyi a). null si pa valid. */
export function normalizePhone(raw: string): string | null {
  const d = (raw ?? "").replace(/\D/g, "");
  if (d.length < 8 || d.length > 15) return null;
  // Nimewo lokal Ayiti (8 chif) → 509 + nimewo a, pou menm moun nan pa ka kreye de esè ak/san endikatif.
  return d.length === 8 ? `509${d}` : d;
}

/** Fòm kanonik imèl la: gmail inyore pwen yo ak "+etikèt". Sèvi pou "yon sèl esè pou chak imèl". */
export function canonicalEmail(raw: string): string {
  const e = (raw ?? "").trim().toLowerCase();
  const at = e.lastIndexOf("@");
  if (at < 1) return e;
  let local = e.slice(0, at);
  let domain = e.slice(at + 1);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.split("+")[0].replace(/\./g, "");
  return `${local}@${domain}`;
}

export function makeCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashCode(email: string, code: string): string {
  return createHash("sha256").update(`${email.trim().toLowerCase()}:${code}`).digest("hex");
}

export function codesMatch(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Modpas chwazi pa moun nan: omwen 8 karaktè. */
export function passwordProblem(pw: string): string | null {
  if (typeof pw !== "string" || pw.length < 8) return "Modpas la dwe gen omwen 8 karaktè.";
  if (pw.length > 100) return "Modpas la twò long.";
  return null;
}
