"use client";

// The plain-words landing for a visitor who reached /pricing/ by clicking a
// buy control while payment is not connected yet (the Worker's
// /api/pay/checkout sends navigations here as /pricing/?checkout=soon).
// Static export renders nothing server-side; the query is read on the client.

import { useEffect, useState } from "react";

export function CheckoutSoon() {
  const [soon, setSoon] = useState(false);
  useEffect(() => {
    setSoon(new URLSearchParams(window.location.search).get("checkout") === "soon");
  }, []);
  if (!soon) return null;
  return (
    <p role="status" className="price-notice">
      Checkout isn&apos;t connected yet, so the paid plans can&apos;t be bought at the moment — they open as soon as
      payment is switched on. The checker stays free: paste your cover letter and check it within the free daily limit.
    </p>
  );
}

export default CheckoutSoon;
