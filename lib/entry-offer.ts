// The pricing contract's entry offer and plan allowances, as the site sells
// them (.shipsite/plan/backend-contract.md and pricing.md: Pro $1.95 for the
// first month, then $9/month; anonymous free 2 full checks a day, Pro
// 120/month). Tier ids and prices live in the payment platform's products;
// the checkout link points at the site's own Worker route.
import type { PaywallOffer } from "@/components/Paywall";

export const ENTRY_OFFER: PaywallOffer = {
  id: "pro-first-month",
  tierId: "pro_monthly",
  button: "Get Pro — $1.95 for your first month",
  terms: "Then $9/month. Cancel anytime.",
  href: "/api/pay/checkout?plan=pro_monthly",
};

/** What Pro adds, from the contract's entitlements (shown as offer bullets). */
export const ENTRY_BULLETS = [
  "120 full AI checks a month",
  "Score with per-dimension notes and rewrite suggestions",
  "Letters and application emails up to 15,000 characters",
];

/** The free allowance beside the paid one, for the limit moment. */
export const PLAN_LIMITS = { free: 2, paid: 120 };
