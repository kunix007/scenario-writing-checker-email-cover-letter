"use client";

// Fires the site's page_view event once per page load, with the analytics
// mode the config asks for (aggregate unless the owner turns it down).

import { useEffect } from "react";
import { initAnalytics, trackPageView } from "@/lib/analytics";

export function EventsReporter({ analytics }: { analytics?: string }) {
  useEffect(() => {
    initAnalytics(analytics === "off" ? "off" : analytics === "session" ? "session" : "aggregate");
    trackPageView();
  }, [analytics]);
  return null;
}
