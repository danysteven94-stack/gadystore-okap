"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PLANS, PLAN_IDS, whatsappPlanUrl, type PlanId } from "@/lib/plans";
import { resetRole } from "@/lib/use-role";

type Panel = null | "login" | "signup";

const inputClass =
  "w-full border border-ink/15 dark:border-dark-border rounded px-3 py-2 mb-3 text-sm bg-transparent focus:outline-none focus:ring-2 focus:ring-forest/30";
const labelClass = "block text-left text-xs font-medium text-ink/70 dark:text-white/70 mb-1";

/** Bouton "Konekte" ak "Kreye yon kont": anyen pa parèt jiskaske moun nan klike sou yon bouton. */
export function HomeActions() {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);

  // Konekte
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);

  // Kreye yon kont
  const [suName, setSuName] = useState("");
  const [suEmail, setSuEmail] = useState("");
  const [suError, setSuError] = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    if (!email.trim() || password.length < 6) {
      setLoginError("Antre yon imèl ak yon mo de pas valid.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; mfaRequired?: boolean; mustChangePassword?: boolean };
      if (!res.ok) {
        setLoginError(data.error || `Koneksyon echwe (kòd ${res.status}).`);
        setLoading(false);
        return;
      }
      if (data.mustChangePassword) return router.push("/change-password");
      if (data.mfaRequired) return router.push("/login?step=mfa");
      resetRole();
      router.push("/dashboard");
      router.refresh();
    } catch {
      setLoading(false);
      setLoginError("Erè rezo — verifye koneksyon entènèt ou epi eseye ankò.");
    }
  }

  function openWhatsapp(planId?: PlanId) {
    const name = suName.trim();
    const mail = suEmail.trim();
    if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(mail)) {
      setSuError("Antre non ou ak yon imèl valid anvan ou chwazi plan an.");
      return;
    }
    setSuError("");
    window.open(whatsappPlanUrl(planId, { name, email: mail }), "_blank", "noopener,noreferrer");
  }

  const toggle = (p: Exclude<Panel, null>) => setPanel((cur) => (cur === p ? null : p));

  return (
    <div>
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => toggle("login")}
          aria-expanded={panel === "login"}
          className="block w-full rounded-card bg-ink text-white dark:bg-white dark:text-ink py-3 text-sm font-medium"
        >
          Konekte (pwopriyetè / anplwaye)
        </button>
        <button
          type="button"
          onClick={() => toggle("signup")}
          aria-expanded={panel === "signup"}
          className="block w-full rounded-card border border-forest text-forest py-3 text-sm font-medium"
        >
          Kreye yon kont
        </button>
      </div>

      {panel === "login" && (
        <form onSubmit={handleLogin} className="mt-5 text-left">
          <label htmlFor="home-email" className={labelClass}>Imèl (kont ou)</label>
          <input
            id="home-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
          <label htmlFor="home-password" className={labelClass}>Mo de pas</label>
          <input
            id="home-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
          {loginError && <p className="text-sm text-brick mb-3" role="alert">{loginError}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-card bg-forest text-white py-2.5 text-sm font-medium disabled:opacity-60"
          >
            {loading ? "Ap konekte..." : "Konekte"}
          </button>
          <a href="/forgot-password" className="block text-center text-xs text-forest underline mt-3">
            Mo de pas bliye?
          </a>
        </form>
      )}

      {panel === "signup" && (
        <div className="mt-5 text-left">
          <p className="text-xs text-ink/60 dark:text-white/60 mb-3">
            Bay non ak imèl ou, chwazi yon plan, epi WhatsApp ap louvri dirèkteman pou w pale ak nou.
          </p>
          <label htmlFor="su-name" className={labelClass}>Non ou</label>
          <input id="su-name" autoComplete="name" value={suName} onChange={(e) => setSuName(e.target.value)} className={inputClass} />
          <label htmlFor="su-email" className={labelClass}>Imèl ou</label>
          <input id="su-email" type="email" autoComplete="email" value={suEmail} onChange={(e) => setSuEmail(e.target.value)} className={inputClass} />
          <div className="space-y-2 mt-1">
            {PLAN_IDS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => openWhatsapp(id)}
                className="w-full text-left flex items-center justify-between gap-3 rounded border border-ink/15 dark:border-dark-border px-3 py-2.5 text-sm hover:bg-forest/5"
              >
                <span>
                  <span className="block font-medium">{PLANS[id].label}</span>
                  <span className="block text-xs text-ink/55 dark:text-white/55">{PLANS[id].description}</span>
                </span>
                <span className="font-bold text-forest whitespace-nowrap">{PLANS[id].priceHtg} HTG</span>
              </button>
            ))}
          </div>
          {suError && <p className="text-sm text-brick mt-3" role="alert">{suError}</p>}
          <button
            type="button"
            onClick={() => openWhatsapp()}
            className="block text-center w-full bg-forest text-white rounded-card py-2.5 text-sm font-medium mt-4"
          >
            Kontakte nou sou WhatsApp
          </button>
        </div>
      )}
    </div>
  );
}
