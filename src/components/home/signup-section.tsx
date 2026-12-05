"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n/language-provider";
import { tr } from "@/lib/i18n/tr";
import { PLANS, PAID_PLAN_IDS, TRIAL_DAYS, whatsappPlanUrl, type PlanId } from "@/lib/plans";

const inputClass =
  "w-full border border-ink/15 dark:border-dark-border rounded px-3 py-2 mb-3 text-sm bg-transparent focus:outline-none focus:ring-2 focus:ring-forest/30";
const labelClass = "block text-left text-xs font-medium text-ink/70 dark:text-white/70 mb-1";

/**
 * Bouton "Kreye yon kont" + panèl la. Anyen pa parèt jiskaske moun nan klike.
 * - Esè gratis: moun nan kreye kont li poukont li (pa gen WhatsApp).
 * - Plan peye yo: toujou pase pa WhatsApp.
 * Kontwole de deyò (open/onToggle) pou paj dakèy la ka fèmen lòt panèl la.
 */
export function SignupSection({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { lang } = useLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [waError, setWaError] = useState("");

  async function startTrial(e?: React.FormEvent) {
    e?.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup-trial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: name,
          email,
          phone,
          password,
          ...(needsCode && code ? { code } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; needsCode?: boolean; loggedIn?: boolean };
      if (!res.ok) {
        setError(data.error || `Erè (kòd ${res.status}).`);
        return;
      }
      if (data.needsCode) {
        setNeedsCode(true);
        setCode("");
        return;
      }
      if (data.loggedIn) window.location.assign("/dashboard");
    } catch {
      setError(tr(lang, { ht: "Koneksyon echwe. Eseye ankò.", fr: "Connexion échouée. Réessayez.", en: "Connection failed. Try again." }));
    } finally {
      setLoading(false);
    }
  }

  function openWhatsapp(planId?: PlanId) {
    const n = name.trim();
    const mail = email.trim();
    if (n.length < 2 || !/^\S+@\S+\.\S+$/.test(mail)) {
      setWaError(tr(lang, {
        ht: "Antre non ou ak yon imèl valid anvan ou chwazi plan an.",
        fr: "Entrez votre nom et un e-mail valide avant de choisir un plan.",
        en: "Enter your name and a valid email before choosing a plan.",
      }));
      return;
    }
    setWaError("");
    window.open(whatsappPlanUrl(planId, { name: n, email: mail }), "_blank", "noopener,noreferrer");
  }

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="block w-full rounded-card border border-forest text-forest py-3 text-sm font-medium"
      >
        {tr(lang, { ht: "Kreye yon kont", fr: "Créer un compte", en: "Create an account" })}
      </button>

      {open && (
        <div className="mt-5 text-left">
          <form onSubmit={startTrial}>
            <h3 className="font-display text-base mb-1">
              {tr(lang, {
                ht: `Esè gratis ${TRIAL_DAYS} jou`,
                fr: `Essai gratuit ${TRIAL_DAYS} jours`,
                en: `${TRIAL_DAYS}-day free trial`,
              })}
            </h3>
            <p className="text-xs text-ink/60 dark:text-white/60 mb-3">
              {tr(lang, {
                ht: `Kreye kont ou kounye a, san kat. Menm limit ak plan ${PLANS.solo_shop.priceHtg} HTG a.`,
                fr: `Créez votre compte maintenant, sans carte. Mêmes limites que le plan ${PLANS.solo_shop.priceHtg} HTG.`,
                en: `Create your account now, no card needed. Same limits as the ${PLANS.solo_shop.priceHtg} HTG plan.`,
              })}
            </p>

            <label htmlFor="su-name" className={labelClass}>{tr(lang, { ht: "Non ou", fr: "Votre nom", en: "Your name" })}</label>
            <input id="su-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} disabled={needsCode} className={inputClass} />
            <label htmlFor="su-email" className={labelClass}>{tr(lang, { ht: "Imèl ou", fr: "Votre e-mail", en: "Your email" })}</label>
            <input id="su-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={needsCode} className={inputClass} />
            <label htmlFor="su-phone" className={labelClass}>{tr(lang, { ht: "Telefòn (WhatsApp)", fr: "Téléphone (WhatsApp)", en: "Phone (WhatsApp)" })}</label>
            <input id="su-phone" type="tel" autoComplete="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={needsCode} className={inputClass} />
            <label htmlFor="su-password" className={labelClass}>{tr(lang, { ht: "Modpas (omwen 8 karaktè)", fr: "Mot de passe (8 caractères min.)", en: "Password (at least 8 characters)" })}</label>
            <input id="su-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={needsCode} className={inputClass} />

            {needsCode && (
              <>
                <p className="text-xs text-forest mb-2">
                  {tr(lang, {
                    ht: "Nou voye yon kòd 6 chif sou imèl ou. Antre l la a.",
                    fr: "Nous avons envoyé un code à 6 chiffres à votre e-mail. Saisissez-le ici.",
                    en: "We sent a 6-digit code to your email. Enter it here.",
                  })}
                </p>
                <label htmlFor="su-code" className={labelClass}>{tr(lang, { ht: "Kòd verifikasyon", fr: "Code de vérification", en: "Verification code" })}</label>
                <input
                  id="su-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  className={inputClass}
                />
              </>
            )}

            {error && <p className="text-sm text-brick mb-3" role="alert">{error}</p>}

            <button
              type="submit"
              disabled={loading || (needsCode && code.length !== 6)}
              className="block text-center w-full bg-forest text-white rounded-card py-2.5 text-sm font-medium disabled:opacity-50"
            >
              {loading
                ? "…"
                : needsCode
                  ? tr(lang, { ht: "Konfime epi kreye kont", fr: "Confirmer et créer le compte", en: "Confirm and create account" })
                  : tr(lang, { ht: "Kòmanse esè gratis la", fr: "Commencer l'essai gratuit", en: "Start the free trial" })}
            </button>
            {needsCode && (
              <button
                type="button"
                onClick={() => { setNeedsCode(false); setCode(""); setError(""); }}
                className="block w-full text-center text-xs text-ink/60 dark:text-white/60 underline mt-2"
              >
                {tr(lang, { ht: "Chanje enfòmasyon yo / voye kòd la ankò", fr: "Modifier les informations / renvoyer le code", en: "Edit details / resend code" })}
              </button>
            )}
          </form>

          <div className="mt-6 pt-5 border-t border-ink/10 dark:border-dark-border">
            <p className="text-xs text-ink/60 dark:text-white/60 mb-3">
              {tr(lang, {
                ht: "Oswa chwazi yon plan peye. WhatsApp ap louvri dirèkteman pou w pale ak nou (itilize non ak imèl ki anlè a).",
                fr: "Ou choisissez un plan payant. WhatsApp s'ouvre directement pour nous écrire (avec le nom et l'e-mail ci-dessus).",
                en: "Or pick a paid plan. WhatsApp opens directly to message us (using the name and email above).",
              })}
            </p>
            <div className="space-y-2">
              {PAID_PLAN_IDS.map((id) => (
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
            {waError && <p className="text-sm text-brick mt-3" role="alert">{waError}</p>}
            <button
              type="button"
              onClick={() => openWhatsapp()}
              className="block text-center w-full border border-forest text-forest rounded-card py-2.5 text-sm font-medium mt-4"
            >
              {tr(lang, { ht: "Kontakte nou sou WhatsApp", fr: "Nous contacter sur WhatsApp", en: "Contact us on WhatsApp" })}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
