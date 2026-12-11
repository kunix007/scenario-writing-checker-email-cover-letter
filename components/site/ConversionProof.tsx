"use client";

// The pricing page's real-usage proof (owner request: 展示近 7 天的真实结果数).
// It reads GET /api/conversion-proof on this site's own origin and renders only
// the counts the Worker returns when its usage switch is "live" — the page
// never types a count itself, so nothing here can be invented: no results, no
// testimonials, no names. When the Worker has no event log yet (or fails), the
// block stays absent rather than showing a made-up number.
// It also reports the "saw the offer" step of the conversion funnel once per
// page load: price_view.

import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";

type Usage = {
  live?: boolean;
  visits7d?: number;
  toolStarts7d?: number;
  results7d?: number;
  resultsTotal?: number;
};

const count = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;

export function ConversionProof() {
  const [usage, setUsage] = useState<Usage | null>(null);

  useEffect(() => {
    let alive = true;
    track("price_view", { where: "pricing-page" });
    fetch("/api/conversion-proof", { headers: { accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { usage?: Usage } | null) => {
        if (alive && data?.usage?.live) setUsage(data.usage);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!usage?.live) return null;

  return (
    <div className="price-proof" role="status">
      <p>
        Real usage, last 7 days: {count(usage.visits7d)} visits ·{" "}
        {count(usage.results7d)} letters scored ({count(usage.resultsTotal)} all time). Counted
        from this site&apos;s own anonymous event log — every number here is a real one.
      </p>
    </div>
  );
}

export default ConversionProof;
