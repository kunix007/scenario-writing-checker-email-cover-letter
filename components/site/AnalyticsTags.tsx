"use client";

// The owner's analytics tags, from lib/site-config.json `analyticsTags`.
// Shipsite keeps that object current from the owner's settings, so an id
// change never needs a code change: everything here reads the config.
//
// Renders nothing; the tags are appended to <head> in an effect, and only on
// the production build (NEXT_PUBLIC_BUILD_ENV=production) — a preview never
// loads analytics.

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

type AnalyticsTags = NonNullable<typeof siteConfig.analyticsTags>;

function appendScript(src: string, attrs: Record<string, string> = {}) {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [name, value] of Object.entries(attrs)) {
    script.setAttribute(name, value);
  }
  document.head.appendChild(script);
}

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;

    const tags = siteConfig.analyticsTags as AnalyticsTags | undefined;
    if (!tags) return;

    // GA4 — gtag.js
    if (tags.ga4) {
      const ga4 = tags.ga4;
      const w = window as typeof window & {
        dataLayer?: unknown[];
        gtag?: (...args: unknown[]) => void;
      };
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag() {
        w.dataLayer!.push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }

    // Microsoft Clarity
    if (tags.clarity) {
      const clarity = tags.clarity;
      const w = window as typeof window & {
        clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
      };
      w.clarity =
        w.clarity ||
        function (...args: unknown[]) {
          (w.clarity!.q = w.clarity!.q || []).push(args);
        };
      appendScript(`https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`);
    }

    // Google Tag Manager
    if (tags.gtm) {
      const gtm = tags.gtm;
      const w = window as typeof window & { dataLayer?: unknown[] };
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
    }

    // Cloudflare Web Analytics
    if (tags.cloudflare) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    // Plausible (self-hosted or cloud; both values come from the config).
    // A script URL that is not a valid https: address is skipped: the loader
    // never guesses a host of its own.
    const plausibleSrc = tags.plausible?.src;
    let plausibleUrl: URL | null = null;
    try {
      if (plausibleSrc) {
        const parsed = new URL(plausibleSrc);
        if (parsed.protocol === "https:") plausibleUrl = parsed;
      }
    } catch {
      plausibleUrl = null;
    }
    if (plausibleUrl) {
      appendScript(plausibleUrl.href, {
        "data-domain": tags.plausible?.domain ?? "",
      });
    }
  }, []);

  return null;
}
