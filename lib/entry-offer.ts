// The pricing contract's entry offer, as the site sells it
// (.shipsite/plan pricing.md, contract_version monetization/1.3): the entry
// tier is Rewrite — $4 for the first month, then $12/month, 150 cloud
// rewrites a month. The checks themselves are free and unmetered on-device.
// Tier ids and prices live in the payment platform's products; the checkout
// link points at the site's own Worker route.
import type { PaywallOffer } from "@/components/Paywall";

export const ENTRY_OFFER: PaywallOffer = {
  id: "rewrite-intro",
  tierId: "rewrite",
  button: "Get Rewrite — $4 first month",
  terms: "then $12/month",
  href: "/api/pay/checkout?plan=rewrite",
};

/** What Rewrite adds over the free check, for the result-moment card: the
 * contract's entitlements, rendered from the UI strings. */

/** The rewrite allowance a paid month carries, for limit and comparison
 * lines (free checking is unmetered, so the free figure is 0 rewrites). */
export const PLAN_LIMITS = { free: 0, paid: 150, unit: "rewrites" } as const;

/** Pro's monthly rewrite allowance (pricing contract: 600 a month) — the
 * upgrade beside a spent Rewrite allowance. */
export const PRO_LIMITS = { paid: 600, unit: "rewrites" } as const;

/** The upgrade at a spent allowance: the contract's Pro entitlements, one
 * tier beside the visitor's current plan, straight to its checkout. */
export const PRO_OFFER: PaywallOffer = {
  id: "pro-monthly",
  tierId: "pro",
  button: "Get Pro — $24/month",
  terms: "then $24/month — cancel anytime",
  href: "/api/pay/checkout?plan=pro",
};
