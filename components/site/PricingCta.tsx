"use client";

// A paid tier's call to action. The checkout is only offered once the site's
// backend says payment is connected (GET /api/pay/plan → keysBound): until
// then the control renders as a disabled coming-soon button that still keeps
// its data-shipsite-checkout hook, so a click can never land on a raw
// payment-connection error. When the backend is ready the same control turns
// into the real checkout link.

import { useEffect, useState } from "react";

export function PricingCta({
  label,
  href,
  product,
  soon,
}: {
  label: string;
  href?: string;
  product?: string;
  soon?: boolean;
}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (soon || !href) return;
    let alive = true;
    fetch("/api/pay/plan")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { keysBound?: boolean } | null) => {
        if (alive && data?.keysBound) setReady(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [soon, href]);

  if (!soon && href && ready) {
    return (
      <a className="btn btn-primary" href={href} data-shipsite-checkout data-product={product ?? ""}>
        {label}
      </a>
    );
  }
  return (
    <button type="button" className="btn price-cta-soon" disabled data-shipsite-checkout data-product={product ?? ""}>
      {label}
    </button>
  );
}

export default PricingCta;
