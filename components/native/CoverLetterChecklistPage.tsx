// The /cover-letter-checklist/ guide: the eight send-ready checks, one worked
// example, the three boxes people skip and the email variant. Same shell,
// type, measure and section system as /how-to-write-a-cover-letter/ and
// /cover-letter-examples/; every word comes from
// content/cover-letter-checklist.json and renders as it is.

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

export function CoverLetterChecklistPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/cover-letter-checklist/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="cover-letter-checklist">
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
              The checklist keeps a finished draft honest; the pages behind it do the rest of the work. The{" "}
              <a href="/cover-letter-examples/">cover letter examples</a> show what a letter looks like when every
              box is ticked, the <a href="/cover-letter-checker-ats/">ATS cover letter checker</a> explains how the
              keyword check is measured, and the <a href="/email-checker/">email checker</a> applies the subject-line
              and greeting rules to an application sent in the body of an email. If you are deciding what goes in
              which document, <a href="/cover-letter-vs-resume/">cover letter vs resume</a> separates the two jobs
              side by side.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default CoverLetterChecklistPage;
