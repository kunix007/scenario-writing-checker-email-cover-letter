// The pricing contract's entry offer and plan allowances, as the site sells
// them (.shipsite/plan/backend-contract.md and pricing.md: Pro $1.95 for the
// first month, then $9/month; free 60 full checks a month, Pro 120/month).
// Tier ids and prices live in the payment platform's products; the checkout
// link points at the site's own Worker route.
import type { PaywallOffer } from "@/components/Paywall";

export const ENTRY_OFFER: PaywallOffer = {
  id: "pro-intro",
  tierId: "pro",
  button: "Get Pro — $1.95 first month",
  terms: "then $9/month",
  href: "/api/pay/checkout?plan=pro",
};

/** What Pro adds, from the contract's entitlements (the checker renders them
 * from the UI strings, so no copy lives here). */

/** The free allowance beside the paid one, for the limit moment. */
export const PLAN_LIMITS = { free: 60, paid: 120, unit: "checks" } as const;
