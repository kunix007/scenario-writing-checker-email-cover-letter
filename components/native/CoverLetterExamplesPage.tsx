// The /cover-letter-examples/ page: worked cover letter examples, each one
// annotated with the sentences that lose points. Same shell, type, measure
// and section system as /methodology/ and /about/; every word comes from
// content/cover-letter-examples.json. Letters and before/after pairs are
// split on line breaks into paragraphs; everything else uses the shared
// ss-cards grid.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];

/** Sections whose item bodies are multi-line letters or before/after pairs. */
const LONG_FORM = new Set(["examples", "before-after"]);

function Paragraphs({ text }: { text: string }) {
  const paragraphs = text.split("\n").filter((line) => line.trim().length > 0);
  return (
    <>
      {paragraphs.map((line, i) => (
        <p key={i}>
          <InlineText text={line} />
        </p>
      ))}
    </>
  );
}

function SectionItems({ section }: { section: PageSection }) {
  const items = section.items ?? [];
  if (LONG_FORM.has(section.id ?? "")) {
    return (
      <>
        {items.map((item: SectionItem) => (
          <div key={item.title} className="ss-cards">
            <div className="ss-card">
              <h3>{item.title}</h3>
              <Paragraphs text={item.body ?? ""} />
            </div>
          </div>
        ))}
      </>
    );
  }
  return (
    <div className="ss-cards">
      {items.map((item: SectionItem) => (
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

export function CoverLetterExamplesPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/cover-letter-examples/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="cover-letter-examples">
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
              {section.body ? (
                <p className="ss-body">
                  <InlineText text={section.body} />
                </p>
              ) : null}
              {section.items?.length ? <SectionItems section={section} /> : null}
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
              Reading finished letters shows the standard; writing yours meets it. The{" "}
              <a href="/how-to-write-a-cover-letter/">step-by-step guide to writing a cover letter</a>{" "}
              walks through each part of the letter, then hands the finished draft to the free checker.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default CoverLetterExamplesPage;
