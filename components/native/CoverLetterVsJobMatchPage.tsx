// The /cover-letter-vs-job-description-match/ guide: aligning a cover letter
// with the posting it answers, then checking the match with the home page's
// free checker. Same shell, type, measure and section system as
// /cover-letter-examples/; every word comes from
// content/cover-letter-vs-job-description-match.json. Item galleries render
// as the shared equal-width ss-cards grid.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { BodyText } from "@/components/site/BodyText";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];

/** Sections whose items read best as a card gallery. */
const ITEM_CARDS: Record<string, boolean> = {
  "five-things-to-mirror": true,
  "mismatches": true,
};

function ItemCards({ section }: { section: PageSection }) {
  const items = section.items ?? [];
  return (
    <div className="ss-cards">
      {items.map((item: SectionItem) => (
        <div key={item.title ?? item.body} className="card ss-card">
          {item.title ? <h3>{item.title}</h3> : null}
          {item.body ? <BodyText text={item.body} className="ss-card-body" /> : null}
        </div>
      ))}
    </div>
  );
}

export function CoverLetterVsJobMatchPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/cover-letter-vs-job-description-match/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="cover-letter-vs-job-description-match">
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
              {section.body ? <BodyText text={section.body} /> : null}
              {section.steps?.length ? (
                <ol className="ss-steps">
                  {section.steps.map((step) => (
                    <li key={step.title}>
                      <div>
                        <h3>{step.title}</h3>
                        <p><InlineText text={step.body} /></p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}
              {ITEM_CARDS[section.id ?? ""] && section.items?.length ? <ItemCards section={section} /> : null}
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
              Matching the posting is one of five steps: the{" "}
              <a href="/how-to-write-a-cover-letter/">step-by-step guide to writing a cover letter</a> puts it in
              order, from the opening line to the close. And before an application goes through{" "}
              <a href="/cover-letter-checker-ats/">automated screening</a>, the ATS checker shows how your letter
              parses once the keywords are in place. And for the greeting that opens the matched letter, the{" "}
              <a href="/how-to-address-a-cover-letter/">salutation guide</a> picks how to address it and the first
              sentence after. And to see the matched fit paragraph working in a finished letter, the{" "}
              <a href="/good-cover-letter-examples/">annotated good cover letter examples</a> quote the posting
              in four different situations.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default CoverLetterVsJobMatchPage;
