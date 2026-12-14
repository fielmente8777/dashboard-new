import { ArrowRight, Check, CircleCheck } from "lucide-react";
import { rupees } from "../../../redux/api/billingApi";
import {
  effectiveMonthly,
  includedUsersText,
  limitText,
  purchasable,
  SUPPORT_LABELS,
  userPrices,
} from "../billingText";

export const SALES_WHATSAPP_URL =
  "https://wa.me/15558476687?text=Hi%20Eazotel%2C%20I%27d%20like%20to%20talk%20about%20the%20Enterprise%20plan";

// The card's bullet points: the plan's own (edited in the admin console), or made from its limits.
const bullets = (plan, apps) => {
  if (plan.highlights?.length) return plan.highlights;
  const included = apps.filter((a) => plan.includedApps.includes(a.code)).map((a) => a.name);
  const credits = plan.limits.aiCreditsPerUser;
  return [
    limitText(plan.limits.properties, plan.limits.properties === 1 ? "property" : "properties"),
    includedUsersText(plan),
    ...(included.length ? [`${included.join(" + ")} included`] : []),
    ...(credits > 0 ? [`${credits.toLocaleString("en-IN")} AI credits / user / month`] : []),
    SUPPORT_LABELS[plan.support] || plan.support,
  ];
};

// One plan to choose: the platform fee per property (per month, after the chosen cycle's
// discount), what one more user costs, and the plan's bullet points.
export default function PlanCard({ plan, apps, cycle, settings, selected, current, onSelect }) {
  const canBuy = purchasable(plan);
  const monthly = effectiveMonthly(plan.price, cycle);
  const discounted = canBuy && monthly < plan.price;
  const { extraUser } = userPrices(plan, settings);

  return (
    <article
      className={`relative flex min-w-0 flex-col rounded-2xl border bg-app-surface p-5 transition ${
        selected
          ? "border-orange-500! shadow-lg ring-2 ring-orange-500/30"
          : plan.featured
            ? "border-orange-500/40!"
            : "border-app-border!"
      }`}
    >
      {(current || plan.featured) && (
        <span
          className={`absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap text-white uppercase ${
            current ? "bg-emerald-600" : "bg-orange-500"
          }`}
        >
          {current ? "Your plan" : "Most popular"}
        </span>
      )}

      <h3 className="text-lg font-bold text-app-text">{plan.name}</h3>
      <p className="mt-1 min-h-10 text-sm leading-snug text-app-text-muted">{plan.tagline}</p>

      <div className="mt-4 min-h-[4.5rem]">
        {canBuy ? (
          <>
            <p className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="text-3xl font-bold tracking-tight text-app-text">{rupees(monthly)}</span>
              <span className="text-sm text-app-text-muted">/month</span>
              {discounted && <span className="text-sm text-app-text-muted line-through">{rupees(plan.price)}</span>}
            </p>
            <p className="mt-1 text-sm font-semibold text-app-text">
              {plan.limits.teamMembers < 0 ? "Unlimited users" : `+ ${rupees(extraUser)} per extra user / month`}
            </p>
          </>
        ) : (
          <>
            <p className="text-3xl font-bold tracking-tight text-app-text">{plan.customPriceLabel || "Let's talk"}</p>
            <p className="mt-1 text-sm font-semibold text-app-text">
              {plan.customPriceNote || "Quote built around your properties"}
            </p>
          </>
        )}
      </div>

      <div className="mt-4">
        {canBuy ? (
          <button
            type="button"
            onClick={onSelect}
            aria-pressed={selected}
            className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-semibold transition ${
              selected
                ? "bg-slate-900 text-white dark:bg-orange-500"
                : "border border-app-border! text-app-text hover:border-orange-500! hover:text-orange-600"
            }`}
          >
            {selected ? (
              <>
                <CircleCheck className="size-4" /> Selected
              </>
            ) : current ? (
              `Renew ${plan.name}`
            ) : (
              `Choose ${plan.name}`
            )}
          </button>
        ) : (
          <a
            href={SALES_WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-app-border! py-2.5 text-sm font-semibold text-app-text hover:border-orange-500! hover:text-orange-600"
          >
            {plan.customCtaLabel || "Talk to sales"} <ArrowRight className="size-4" />
          </a>
        )}
      </div>

      <ul className="mt-5 space-y-1.5 border-t border-app-border! pt-4 text-sm">
        {bullets(plan, apps).map((h) => (
          <li key={h} className="flex gap-2 text-app-text">
            <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" aria-hidden />
            {h}
          </li>
        ))}
      </ul>
    </article>
  );
}
