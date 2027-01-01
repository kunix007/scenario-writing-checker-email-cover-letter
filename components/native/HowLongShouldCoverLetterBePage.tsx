// The /how-long-should-a-cover-letter-be/ length guide: the short answer,
// why the 250–400 range holds, what fits in it, the same letter worked
// inside and outside the range, the fix table and the way back to the
// checker. Same shell, type, measure and section system as
// /cover-letter-examples/ and /how-to-write-a-cover-letter/; every word
// comes from content/how-long-should-a-cover-letter-be.json.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { BodyText } from "@/components/site/BodyText";
import { SectionTable } from "@/components/site/SectionTable";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];

function paragraphs(text: string): string[] {
  return text
    .split("\n\n")
    .map((b) => b.trim())
    .filter(Boolean);
}

/** "What fits in the space": the copy's 1./2./3. block as an ordered list, words exact. */
function NumberedBody({ text }: { text: string }) {
  return (
    <div className="ss-body ss-body-multi">
      {paragraphs(text).map((block) =>
        /^1\. /.test(block) ? (
          <ol key={block.slice(0, 24)}>
            {block
              .split(/(?=\d\. )/)
              .map((step) => step.replace(/^\d\. /, "").trim())
              .map((step) => (
                <li key={step.slice(0, 24)}>
                  <InlineText text={step} />
                </li>
              ))}
          </ol>
        ) : (
          <p key={block.slice(0, 24)}>
            <InlineText text={block} />
          </p>
        ),
      )}
    </div>
  );
}

/**
 * The worked example: the intro paragraph, then the two quoted versions as
 * equal-width cards, then the closing note. The copy labels each version
 * "Before (94 words):" / "After (31 words):"; the labels become the card
 * headings and the quoted letters the card bodies — words unchanged.
 */
function WorkedExample({ text }: { text: string }) {
  const blocks = paragraphs(text);
  const labels = ["Before (94 words):", "After (31 words):"];
  const cardHeadings = ["Before — 94 words", "After — 31 words"];
  const labelIdx = labels.map((label) => blocks.findIndex((b) => b.startsWith(label)));
  const intro = labelIdx[0] > 0 ? blocks.slice(0, labelIdx[0]) : [];
  const closing =
    labelIdx[1] >= 0 && labelIdx[1] + 2 <= blocks.length ? blocks.slice(labelIdx[1] + 2) : [];
  const cards = labels.map((label, i) => {
    const at = labelIdx[i];
    return at >= 0 && blocks[at + 1] ? { heading: cardHeadings[i], quote: blocks[at + 1] } : null;
  });
  return (
    <>
      {intro.length ? <BodyText text={intro.join("\n\n")} /> : null}
      <div className="ss-cards">
        {cards.map((card) =>
          card ? (
            <div key={card.heading} className="ss-card">
              <h3>{card.heading}</h3>
              <p className="ss-card-body">
                <InlineText text={card.quote} />
              </p>
            </div>
          ) : null,
        )}
      </div>
      {closing.length ? <BodyText text={closing.join("\n\n")} /> : null}
    </>
  );
}

/** "Check the length — and everything else — free": each card heading links out. */
const CARD_LINKS = ["/", "/how-to-write-a-cover-letter/", "/cover-letter-examples/"];

function LinkCards({ items }: { items: SectionItem[] }) {
  return (
    <div className="ss-cards">
      {items.map((item, i) => (
        <div key={item.title} className="ss-card">
          <h3>
            <a href={CARD_LINKS[i] ?? "/"}>{item.title}</a>
          </h3>
          <BodyText text={item.body ?? ""} className="ss-card-body" />
        </div>
      ))}
    </div>
  );
}

export function HowLongShouldCoverLetterBePage({
  content,
  config,
}: {
  content: PageContent;
  config: SiteConfig;
}) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <SiteHeader config={config} currentPath="/how-long-should-a-cover-letter-be/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="how-long-should-a-cover-letter-be">
          <div className="ss-container">
            <h1>{content.h1 ?? content.title}</h1>
            {content.heroText ? (
              <p className="ss-body">
                <InlineText text={content.heroText} />
              </p>
            ) : null}
            {content.ctas?.length ? (
              <p className="about-ctas">
                {content.ctas.map((cta) => (
                  <a key={cta.href} className={`btn${cta.primary ? " btn-primary" : ""}`} href={cta.href}>
                    {cta.label}
                  </a>
                ))}
              </p>
            ) : null}
          </div>
        </section>
        {sections.map((section) => (
          <section key={section.id} id={section.id} className="ss-section">
            <div className="ss-container">
              {section.anchors?.map((anchor) => (
                <span key={anchor} id={anchor} className="ss-anchor" aria-hidden="true" />
              ))}
              {section.title ? <h2>{section.title}</h2> : null}
              {section.id === "what-fits" && section.body ? (
                <NumberedBody text={section.body} />
              ) : section.id === "worked-example" && section.body ? (
                <WorkedExample text={section.body} />
              ) : section.body ? (
                <BodyText text={section.body} />
              ) : null}
              {section.table ? <SectionTable section={section} /> : null}
              {section.id === "check-your-draft" && section.items?.length ? (
                <LinkCards items={section.items} />
              ) : null}
            </div>
          </section>
        ))}
        {faq.length ? (
          <section id="faq" className="ss-section">
            <div className="ss-container">
              <h2>Frequently asked questions</h2>
              <div className="ss-faq">
                {faq.map((item) => (
                  <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>
                      <InlineText text={item.answer} />
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        ) : null}
        <section id="related" className="ss-section">
          <div className="ss-container">
            <p className="ss-body">
              Length is one decision at the top of the letter:{" "}
              <a href="/how-to-address-a-cover-letter/">how to address a cover letter</a> picks the salutation and
              the first sentence after it, and the{" "}
              <a href="/cover-letter-vs-job-description-match/">job description match guide</a> lines the rest of
              the letter up with the posting, and the full{\" \"}
              <a href="/how-to-write-a-cover-letter/">how to write a cover letter</a> guide walks the
              whole letter end to end.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default HowLongShouldCoverLetterBePage;
