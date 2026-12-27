// The /how-to-address-a-cover-letter/ salutation guide: the greeting
// decision, what to write without a name, the first sentence after
// "Dear ...", and the greetings to avoid — then the way back to the free
// checker. Same shell, type, measure and section system as
// /how-to-write-a-cover-letter/ and /cover-letter-vs-job-description-match/;
// every word comes from content/how-to-address-a-cover-letter.json. Item
// galleries render as the shared equal-width ss-cards grid.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { BodyText } from "@/components/site/BodyText";
import { SectionTable } from "@/components/site/SectionTable";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];

/** Sections whose items read best as a card gallery. */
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

export function HowToAddressCoverLetterPage({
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
      <SiteHeader config={config} currentPath="/how-to-address-a-cover-letter/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="how-to-address-a-cover-letter">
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
              {section.table ? <SectionTable section={section} /> : null}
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
              The greeting is the first thing the home page scores: paste the finished letter into the{" "}
              <a href="/">free cover letter checker</a> and the hiring-manager salutation is marked with everything
              else. The <a href="/cover-letter-vs-job-description-match/">job description match guide</a> lines the
              body of the letter up with the posting, and the{" "}
              <a href="/how-long-should-a-cover-letter-be/">cover letter length guide</a> keeps the whole thing to
              one page.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default HowToAddressCoverLetterPage;
