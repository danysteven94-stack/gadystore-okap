"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n/language-provider";
import { tr } from "@/lib/i18n/tr";
import { PLANS, PAID_PLAN_IDS, whatsappPlanUrl, type PlanId } from "@/lib/plans";

// Esè gratis la an premye, apre sa plan peye yo.
const SIGNUP_PLAN_IDS: PlanId[] = ["trial", ...PAID_PLAN_IDS];

const inputClass =
  "w-full border border-ink/15 dark:border-dark-border rounded px-3 py-2 mb-3 text-sm bg-transparent focus:outline-none focus:ring-2 focus:ring-forest/30";
const labelClass = "block text-left text-xs font-medium text-ink/70 dark:text-white/70 mb-1";

/**
 * Bouton "Kreye yon kont" + panèl plan yo. Anyen pa parèt jiskaske moun nan klike.
 * Kontwole de deyò (open/onToggle) pou paj dakèy la ka fèmen lòt panèl la.
 */
export function SignupSection({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { lang } = useLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function openWhatsapp(planId?: PlanId) {
    const n = name.trim();
    const mail = email.trim();
    if (n.length < 2 || !/^\S+@\S+\.\S+$/.test(mail)) {
      setError(tr(lang, {
        ht: "Antre non ou ak yon imèl valid anvan ou chwazi plan an.",
        fr: "Entrez votre nom et un e-mail valide avant de choisir un plan.",
        en: "Enter your name and a valid email before choosing a plan.",
      }));
      return;
    }
    setError("");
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
          <p className="text-xs text-ink/60 dark:text-white/60 mb-3">
            {tr(lang, {
              ht: "Bay non ak imèl ou, chwazi yon plan, epi WhatsApp ap louvri dirèkteman pou w pale ak nou.",
              fr: "Donnez votre nom et e-mail, choisissez un plan, et WhatsApp s'ouvre directement pour nous écrire.",
              en: "Enter your name and email, pick a plan, and WhatsApp opens directly so you can message us.",
            })}
          </p>
          <label htmlFor="su-name" className={labelClass}>{tr(lang, { ht: "Non ou", fr: "Votre nom", en: "Your name" })}</label>
          <input id="su-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          <label htmlFor="su-email" className={labelClass}>{tr(lang, { ht: "Imèl ou", fr: "Votre e-mail", en: "Your email" })}</label>
          <input id="su-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          <div className="space-y-2 mt-1">
            {SIGNUP_PLAN_IDS.map((id) => (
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
                <span className="font-bold text-forest whitespace-nowrap">{PLANS[id].priceHtg ? `${PLANS[id].priceHtg} HTG` : tr(lang, { ht: "Gratis", fr: "Gratuit", en: "Free" })}</span>
              </button>
            ))}
          </div>
          {error && <p className="text-sm text-brick mt-3" role="alert">{error}</p>}
          <button
            type="button"
            onClick={() => openWhatsapp()}
            className="block text-center w-full bg-forest text-white rounded-card py-2.5 text-sm font-medium mt-4"
          >
            {tr(lang, { ht: "Kontakte nou sou WhatsApp", fr: "Nous contacter sur WhatsApp", en: "Contact us on WhatsApp" })}
          </button>
        </div>
      )}
    </div>
  );
}
