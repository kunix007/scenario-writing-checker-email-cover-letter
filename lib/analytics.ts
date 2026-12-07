// The site's own event helper. Aggregate by default: anonymous counts, no
// identifiers. "session" mode also carries a random, in-memory sid; "off"
// sends nothing. Nothing here touches cookies, localStorage or any
// cross-visit identifier — every id lives only for this page load.

const RESERVED = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);

export type AnalyticsMode = "off" | "aggregate" | "session";

let mode: AnalyticsMode = "aggregate";
let entranceSent = false;
let attemptNo = 0;

declare global {
  interface Window {
    __shipsiteEvents?: {
      name: string;
      path: string;
      at: string;
      environment?: string;
      props?: Record<string, unknown>;
    }[];
  }
}

export function initAnalytics(next: AnalyticsMode): void {
  mode = next;
}

// An in-memory attempt id for this page load — never persisted.
export function nextAttemptId(): string {
  attemptNo += 1;
  return `attempt-${attemptNo}`;
}

export function track(name: string, props: Record<string, unknown> = {}): void {
  if (typeof window === "undefined" || mode === "off" || RESERVED.has(name)) return;
  const path = typeof window.location === "undefined" ? "/" : window.location.pathname;
  const at = new Date().toISOString();
  const environment = process.env.NODE_ENV === "production" ? "production" : "development";
  const event = { name, path, at, environment, props };
  window.__shipsiteEvents = [...(window.__shipsiteEvents ?? []), event];
  const body: Record<string, unknown> = { name, path, at, environment, props };
  if (mode === "session" && typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    body.sid = crypto.randomUUID();
  }
  const payload = JSON.stringify(body);
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon("/api/_site/events", new Blob([payload], { type: "application/json" }));
      return;
    }
  } catch {
    // fall through to fetch
  }
  void fetch("/api/_site/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
    keepalive: true,
  });
}

export function trackPageView(): void {
  if (entranceSent) {
    track("page_view");
  } else {
    entranceSent = true;
    track("page_view", { entrance: true });
  }
}
