"use client";

// The measurement kit's one mount per page: page views, the selling funnel's
// click hooks, and a watcher that turns data-state changes on the tool roots
// ([data-capability][data-operation]) into task_start / task_complete /
// task_error via lib/shipsite-steps.

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { pageView, track, mayReport } from "@/lib/shipsite-events";
import { installShipsiteFunnel } from "@/lib/shipsite-funnel";
import { TOOL_FRAME, toolState, toolStep, type ToolRun, type ToolState } from "@/lib/shipsite-steps";

export default function SiteEvents() {
  const pathname = usePathname();

  useEffect(() => {
    installShipsiteFunnel(track, mayReport);
  }, []);

  useEffect(() => {
    pageView();
  }, [pathname]);

  useEffect(() => {
    const runs = new WeakMap<Element, ToolRun>();
    const states = new WeakMap<Element, ToolState>();
    const report = (root: Element) => {
      const after = toolState(root.getAttribute("data-state"));
      const before = states.get(root) ?? "idle";
      const run = runs.get(root) ?? { started: 0, open: false };
      const step = toolStep(
        run,
        before,
        after,
        root.getAttribute("data-error") ?? root.getAttribute("data-task-reason"),
      );
      runs.set(root, run);
      states.set(root, after);
      if (step) track(step.name, step.props, { kit: true });
    };
    const scan = (node: ParentNode) => {
      node.querySelectorAll?.(TOOL_FRAME).forEach(report);
      const self = node as Element;
      if (self.matches?.(TOOL_FRAME)) report(self);
    };
    scan(document);
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "attributes" && record.target instanceof Element) report(record.target);
        else record.addedNodes.forEach((node) => { if (node instanceof Element) scan(node); });
      }
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-state", "data-error", "data-task-reason"],
    });
    return () => observer.disconnect();
  }, []);

  return null;
}
