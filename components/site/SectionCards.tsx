import { InlineText } from "@/components/site/InlineText";
import type { PageSection } from "@/lib/content";

/** A section's items as equal-width cards (title + body). Shared by the
 *  content pages whose sections carry plain items without their own
 *  presentation. */
export function SectionCards({ section }: { section: PageSection }) {
  const items = section.items ?? [];
  if (!items.length) return null;
  return (
    <div className="ss-cards">
      {items.map((item) => (
        <div key={item.title} className="ss-card">
          <h3>{item.title}</h3>
          <p>
            <InlineText text={item.body} />
          </p>
        </div>
      ))}
    </div>
  );
}
