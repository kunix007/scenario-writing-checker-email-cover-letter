// The /grammarly-cover-letter-checker/ comparison: what the Grammarly cover
// letter checker catches, two before-and-after rewrites, the worked job-fit
// gap a correctness engine cannot see, and a six-step walk-through of the
// free posting-match checker. Same shell, type, measure and section system
// as /cover-letter-vs-resume/; every word comes from
// content/grammarly-cover-letter-checker.json. Item galleries render as the
// shared equal-width ss-cards grid.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { BodyText } from "@/components/site/BodyText";
import { SectionTable } from "@/components/site/SectionTable";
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

export function GrammarlyCoverLetterCheckerPage({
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
      <SiteHeader config={config} currentPath="/grammarly-cover-letter-checker/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="grammarly-cover-letter-checker">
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
              {section.table ? <SectionTable section={section} /> : null}
              {section.steps?.length ? (
                <ol className="ss-steps">
                  {section.steps.map((step) => (
                    <li key={step.title}>
                      <div>
                        <h3>{step.title}</h3>
                        <p>
                          <InlineText text={step.body} />
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}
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
              A fit check is one step of a send-ready draft: the{" "}
              <a href="/cover-letter-checklist/">cover letter checklist</a> runs the line items before you
              send, the <a href="/cover-letter-checker-ats/">ATS cover letter checker</a> shows how the letter
              itself parses, and when the application goes out by email the{" "}
              <a href="/email-checker/">email checker</a> reviews the message around the attached letter.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default GrammarlyCoverLetterCheckerPage;
