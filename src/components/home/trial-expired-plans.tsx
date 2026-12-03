"use client";

import { useLanguage } from "@/lib/i18n/language-provider";
import { tr } from "@/lib/i18n/tr";
import { PLANS, PAID_PLAN_IDS, whatsappReactivateUrl } from "@/lib/plans";

/**
 * Parèt sou paj login lan lè esè gratis la fini: moun nan chwazi yon plan peye
 * epi WhatsApp louvri pou reaktive kont li.
 */
export function TrialExpiredPlans({ email }: { email: string }) {
  const { lang } = useLanguage();
  return (
    <div className="w-full max-w-sm bg-white dark:bg-dark-surface border border-forest/40 rounded-card p-6">
      <h2 className="font-display text-lg mb-1">
        {tr(lang, { ht: "Esè gratis ou a fini", fr: "Votre essai gratuit est terminé", en: "Your free trial has ended" })}
      </h2>
      <p className="text-xs text-ink/60 dark:text-white/60 mb-4">
        {tr(lang, {
          ht: "Chwazi yon plan pou reaktive kont ou. Done ou yo pa efase.",
          fr: "Choisissez un plan pour réactiver votre compte. Vos données ne sont pas supprimées.",
          en: "Choose a plan to reactivate your account. Your data has not been deleted.",
        })}
      </p>
      <div className="space-y-2">
        {PAID_PLAN_IDS.map((id) => (
          <a
            key={id}
            href={whatsappReactivateUrl(id, { email })}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full text-left flex items-center justify-between gap-3 rounded border border-ink/15 dark:border-dark-border px-3 py-2.5 text-sm hover:bg-forest/5"
          >
            <span>
              <span className="block font-medium">{PLANS[id].label}</span>
              <span className="block text-xs text-ink/55 dark:text-white/55">{PLANS[id].description}</span>
            </span>
            <span className="font-bold text-forest whitespace-nowrap">{PLANS[id].priceHtg} HTG</span>
          </a>
        ))}
      </div>
    </div>
  );
}
