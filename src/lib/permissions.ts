// RBAC pi (san Redis/jose) — fasil pou teste epi pataje ant middleware, API ak UI.
export type UserRole = "admin" | "admin_limite" | "gestionnaire" | "caissier";

/** Contrôle d'accès basé sur les rôles (RBAC) */
export const permissions: Record<UserRole, string[]> = {
  admin: ["*"],
  // admin_limite: administratè kreye pa yon lòt administratè. PA gen "*" → pa ka kreye kont,
  // pa ka kreye/efase antrepriz, pa gen backup/odit/envestisman. Li wè SÈLMAN antrepriz
  // kont ki kreye l la asiyen l (menm mekanis ak jesyonè/kesye).
  admin_limite: ["sales:write", "stock:read", "products:write", "invoices:write", "invoices:print", "reports:read"],
  // gestionnaire: jere pwodwi/stok; PA jere itilizatè ni backup (sa yo se pou admin ak "*").
  gestionnaire: ["sales:write", "stock:read", "products:write", "invoices:write", "reports:read"],
  // caissier: sèlman vann ak enprime fakti.
  caissier: ["sales:write", "invoices:print"],
};

export function can(role: UserRole, action: string): boolean {
  const allowed = permissions[role];
  if (!allowed) return false; // wòl enkoni → refize
  return allowed.includes("*") || allowed.includes(action);
}

/** Pri nan vant dwe koresponn ak pri pwodwi a sou sèvè a (tolerans santim). */
export function pricesMatch(clientPrice: number, serverPrice: number): boolean {
  return Math.abs(clientPrice - serverPrice) <= 0.005;
}
