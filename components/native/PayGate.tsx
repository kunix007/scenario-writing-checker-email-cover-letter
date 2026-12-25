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

/** A tier's row in the plans table, as /api/pay/plan reports it. */
export type PlanRow = { tier: string; allowance: number; billing_period: string };
let planRows: PlanRow[] | null = null;
let planRowsInflight: Promise<PlanRow[]> | null = null;

function fetchPlanRows(): Promise<PlanRow[]> {
  if (planRows) return Promise.resolve(planRows);
  if (!planRowsInflight) {
    planRowsInflight = fetch("/api/pay/plan", { headers: { Accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        planRows = Array.isArray(body?.plans) ? (body.plans as PlanRow[]) : [];
        return planRows;
      })
      .catch(() => {
        planRows = [];
        return planRows;
      });
  }
  return planRowsInflight;
}

function usePayPlanRows(): PlanRow[] | null {
  const [rows, setRows] = useState<PlanRow[] | null>(planRows);
  useEffect(() => {
    let alive = true;
    fetchPlanRows().then((value) => {
      if (alive) setRows(value);
    });
    return () => {
      alive = false;
    };
  }, []);
  return rows;
}

/** One allowance figure in the comparison table, read from /api/pay/plan's
 * answer — the same plans table the checker's quota enforces — so the page
 * never restates a number the Worker decides. The approved copy's figure is
 * what renders until the answer arrives (and if the fetch fails), so the
 * static page and the hydrated page show the same numbers. */
export function AllowanceCell({ label, tier, fallback }: { label: string; tier: string; fallback: string }) {
  const rows = usePayPlanRows();
  if (!rows || rows.length === 0) return <>{fallback}</>;
  if (label === "Full AI checks a month") {
    const match = rows.find((row) => row.tier === tier && row.billing_period === "month");
    if (match) return <>{match.allowance}</>;
  }
  if (label === "Checks without signing in") {
    const match = rows.find((row) => row.tier === "anonymous");
    if (match) return <>{match.allowance} a day</>;
  }
  return <>{fallback}</>;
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
export function PlanCheckoutCta({
  cta,
  note,
  moment,
  offer,
}: {
  cta: PlanCta;
  note: string;
  moment?: string;
  offer?: string;
}) {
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
            data-shipsite-cta
            data-shipsite-moment={moment ?? "page"}
            data-shipsite-offer={offer}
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
          data-shipsite-cta
          data-shipsite-moment={moment ?? "page"}
          data-shipsite-offer={offer}
        >
          {cta.label}
        </a>
      )}
    </p>
  );
}
