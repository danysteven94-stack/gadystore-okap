"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SignupSection } from "@/components/home/signup-section";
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
        <SignupSection open={panel === "signup"} onToggle={() => toggle("signup")} />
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
    </div>
  );
}
