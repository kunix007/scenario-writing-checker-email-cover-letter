"use client";

// The guest buyer's restore path: signing in sends the Worker to match the
// Google-verified email against the paid order server-side, so the same
// entitlement returns on any device the visitor signs in from. The control
// stays in the tree with its data-shipsite-restore-purchase hook; while the
// backend reports sign-in not ready it is disabled beside a plain note, the
// same gate the checkout controls use for sales readiness.

import { useEffect, useState } from "react";

let cached: boolean | null = null;
let inflight: Promise<boolean> | null = null;

function fetchSignInReady(): Promise<boolean> {
  if (cached !== null) return Promise.resolve(cached);
  if (!inflight) {
    inflight = fetch("/api/auth/config", { headers: { Accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        cached = Boolean(body?.sign_in_ready);
        return cached;
      })
      .catch(() => {
        cached = false;
        return false;
      });
  }
  return inflight;
}

export function RestorePurchase({ label, note }: { label: string; note: string }) {
  const [ready, setReady] = useState<boolean | null>(cached);
  useEffect(() => {
    let alive = true;
    fetchSignInReady().then((value) => {
      if (alive) setReady(value);
    });
    return () => {
      alive = false;
    };
  }, []);
  return (
    <p className="price-manage">
      {ready ? (
        <a href="/api/auth/google/start?returnTo=%2Fpricing%2F" data-shipsite-restore-purchase>
          {label}
        </a>
      ) : (
        <>
          <button
            type="button"
            className="btn price-cta-soon"
            disabled
            aria-disabled="true"
            data-shipsite-restore-purchase
          >
            {label}
          </button>
          <span className="price-soon-note">{note}</span>
        </>
      )}
    </p>
  );
}

export default RestorePurchase;
