"use client";

// The pages' single import point for the checker. All copy arrives as `t`
// (uiStringsFor(language) from the page); the scoring runs in the browser.

import CheckToolPanel, { type CheckToolProps } from "./CheckToolPanel";

export type { CheckToolProps };

export function CheckTool(props: CheckToolProps) {
  return <CheckToolPanel {...props} />;
}

export default CheckTool;
