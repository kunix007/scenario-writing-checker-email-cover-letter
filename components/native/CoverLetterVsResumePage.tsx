// The /cover-letter-vs-resume/ comparison: what the resume and the cover
// letter are each for, the one experience written twice, the paste-in
// mistake and what never to repeat verbatim. Same shell, type, measure and
// section system as /cover-letter-vs-job-description-match/; every word
// comes from content/cover-letter-vs-resume.json. Item galleries render as
// the shared equal-width ss-cards grid.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { BodyText } from "@/components/site/BodyText";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];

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

export function CoverLetterVsResumePage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/cover-letter-vs-resume/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="cover-letter-vs-resume">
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
              {section.items?.length ? <ItemCards section={section} /> : null}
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
              Keeping the two documents apart is one step of a send-ready draft: the{" "}
              <a href="/cover-letter-checklist/">cover letter checklist</a> runs the line items before you send,
              and the <a href="/cover-letter-checker-ats/">ATS cover letter checker</a> shows how the letter
              itself parses once the resume's numbers stay in the resume. And when the letter has to earn its
              place against the posting, the{" "}
              <a href="/cover-letter-vs-job-description-match/">job-description match guide</a> aligns it with
              the role's own words.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default CoverLetterVsResumePage;
