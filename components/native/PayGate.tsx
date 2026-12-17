"use client";

// One readiness gate for every purchase control: the page renders its
// checkout link only after the Worker's /api/pay/plan reports sales ready
// (`sales_live`: payment keys bound and the plans seeded). Until then each
// paid tier shows a plain coming-soon note — the control stays in the tree
// with its data-shipsite-checkout hook, but it is disabled and links nowhere.

import { useEffect, useState } from "react";

export type PlanCta = {
  label?: string;
  href?: string;
  soon?: boolean;
  product?: string;
};

let cached: boolean | null = null;
let inflight: Promise<boolean> | null = null;

function fetchPayReady(): Promise<boolean> {
  if (cached !== null) return Promise.resolve(cached);
  if (!inflight) {
    inflight = fetch("/api/pay/plan", { headers: { Accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        cached = Boolean(body?.sales_live);
        return cached;
      })
      .catch(() => {
        cached = false;
        return false;
      });
  }
  return inflight;
}

/** true = the backend says the plan is ready; false = not ready (or unreachable); null = still asking. */
export function usePayReady(): boolean | null {
  const [ready, setReady] = useState<boolean | null>(cached);
  useEffect(() => {
    let alive = true;
    fetchPayReady().then((value) => {
      if (alive) setReady(value);
    });
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}

/** A plan's call to action. A checkout link renders only when the backend
 * reports the plan ready; while it does not, the same control stays in the
 * tree (disabled, still carrying data-shipsite-checkout) beside a plain
 * coming-soon note. A non-checkout CTA (the free plan's own link) is not gated. */
export function PlanCheckoutCta({ cta, note }: { cta: PlanCta; note: string }) {
  const ready = usePayReady();
  const toCheckout = /^\/api\/pay\/checkout(?:[/?#]|$)/.test(cta.href ?? "");
  const gated = toCheckout && ready !== true;
  const product = cta.product ?? "";
  return (
    <p className="price-cta">
      {gated ? (
        <>
          <button
            type="button"
            className="btn price-cta-soon"
            disabled
            aria-disabled="true"
            data-shipsite-checkout
            data-product={product}
          >
            {cta.label}
          </button>
          <span className="price-soon-note">{note}</span>
        </>
      ) : (
        <a
          className="btn btn-primary"
          href={cta.href}
          data-shipsite-checkout
          data-product={product}
        >
          {cta.label}
        </a>
      )}
    </p>
  );
}
