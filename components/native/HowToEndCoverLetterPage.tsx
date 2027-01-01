// The /how-to-end-a-cover-letter/ guide: what the closing paragraph must do,
// the sign-off block, weak endings fixed line by line, three closing
// templates and the pre-send check. Same shell, type, measure and section
// system as /how-to-write-a-cover-letter/ and /cover-letter-examples/;
// every word comes from content/how-to-end-a-cover-letter.json.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { BodyText } from "@/components/site/BodyText";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];

function SectionItems({ section }: { section: PageSection }) {
  const items = section.items ?? [];
  return (
    <div className="ss-cards">
      {items.map((item: SectionItem) => (
        <div key={item.title} className="ss-card">
          {item.anchors?.map((anchor) => (
            <span key={anchor} id={anchor} className="ss-anchor" aria-hidden="true" />
          ))}
          <h3>{item.title}</h3>
          <BodyText text={item.body ?? ""} className="ss-card-body" />
        </div>
      ))}
    </div>
  );
}

export function HowToEndCoverLetterPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/how-to-end-a-cover-letter/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="how-to-end-a-cover-letter">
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
              {section.body ? <BodyText text={section.body} /> : null}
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
              The close only restates what the letter proved, so the rest has to hold up too: the{" "}
              <a href="/cover-letter-vs-job-description-match/">job-description match guide</a> shows how to
              find the evidence worth restating, and the{" "}
              <a href="/how-long-should-a-cover-letter-be/">letter length guide</a> keeps the whole page to
              the length a recruiter reads, and the full{\" \"}
              <a href=\"/how-to-write-a-cover-letter/\">how to write a cover letter</a> guide walks the
              whole letter end to end. When the draft goes out as an application email, run it through
              the <a href=\"/email-checker/\">email checker</a> before you send.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default HowToEndCoverLetterPage;
