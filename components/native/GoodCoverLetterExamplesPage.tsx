// The /good-cover-letter-examples/ guide: four annotated letters, one per
// common situation (referral, no referral, career change, no experience).
// Same shell, type, measure and section system as /how-to-write-a-cover-letter/
// and /cover-letter-examples/; every word comes from
// content/good-cover-letter-examples.json. The quoted letter in each example
// renders as blockquotes inside the same ss-card figure the examples page
// uses; the "why it works" notes render as the shared equal-width ss-cards
// gallery.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { BodyText } from "@/components/site/BodyText";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];

/**
 * An example's body holds three kinds of block: prose paragraphs, bold
 * markers ("**The letter:**") and the quoted letter itself, one "> " line
 * per paragraph of the letter. Quotes render as blockquotes, everything
 * else as the shared measure.
 */
function ExampleBody({ text }: { text: string }) {
  const blocks = text
    .split("\n\n")
    .map((b) => b.trim())
    .filter(Boolean);
  return (
    <div className="ss-body ss-body-multi">
      {blocks.map((block, i) =>
        block.startsWith(">") ? (
          <blockquote key={i} className="letter-quote">
            <InlineText text={block.replace(/^>\s?/gm, "").trim()} />
          </blockquote>
        ) : (
          <p key={i}>
            <InlineText text={block} />
          </p>
        ),
      )}
    </div>
  );
}

/** Sections that carry a letter: one figure per section, like the examples page. */
const LETTER_SECTIONS: Record<string, boolean> = {
  "example-referral": true,
  "example-no-referral": true,
  "example-career-change": true,
  "example-no-experience": true,
};

/** The "why it works, line by line" notes: the shared equal-width card grid. */
function ItemCards({ section }: { section: PageSection }) {
  const items = section.items ?? [];
  return (
    <div className="ss-cards">
      {items.map((item: SectionItem) => (
        <div key={item.title} className="ss-card">
          <h3>{item.title}</h3>
          {item.body ? <BodyText text={item.body} className="ss-card-body" /> : null}
        </div>
      ))}
    </div>
  );
}

export function GoodCoverLetterExamplesPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/good-cover-letter-examples/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="good-cover-letter-examples">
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
              {section.title ? <h2>{section.title}</h2> : null}
              {LETTER_SECTIONS[section.id ?? ""] && section.body ? (
                <ExampleBody text={section.body} />
              ) : section.body ? (
                <BodyText text={section.body} />
              ) : null}
              {LETTER_SECTIONS[section.id ?? ""] && section.items?.length ? <ItemCards section={section} /> : null}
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
              These four letters are chosen by situation; the{" "}
              <a href="/cover-letter-examples/">cover letter examples directory</a> collects samples by job title
              instead, so you can also read one written for the exact role you are applying to. The
              career-change letter above also opens as a{" "}
              <a href="/career-change-cover-letter/">career change cover letter example</a> you can edit and
              rescore in place. And when your own draft quotes the posting, the{" "}
              <a href="/cover-letter-vs-job-description-match/">cover letter vs. job description match guide</a>{" "}
              shows how to check every requirement is covered before you send it.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default GoodCoverLetterExamplesPage;
