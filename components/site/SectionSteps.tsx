import { InlineText } from "@/components/site/InlineText";
import type { PageSection } from "@/lib/content";

/** A section's ordered steps as the shared numbered list (.ss-steps). The
 *  list supplies the number, so a step title that already carries one
 *  ("1. Read the posting first") drops it here to avoid counting twice. */
export function SectionSteps({ section }: { section: PageSection }) {
  const steps = section.steps ?? [];
  if (!steps.length) return null;
  return (
    <ol className="ss-steps">
      {steps.map((step) => (
        <li key={step.title}>
          <div>
            <h3>{step.title.replace(/^\d+[.)]\s*/, "")}</h3>
            <p>
              <InlineText text={step.body} />
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
