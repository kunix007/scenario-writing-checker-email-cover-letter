// The /how-to-start-a-cover-letter/ guide: why the first two lines decide,
// the greeting, three plug-and-play openings, three openings to fix, and
// from opening to finished letter. Same shell, type, measure and section
// system as /how-to-write-a-cover-letter/; every word comes from
// content/how-to-start-a-cover-letter.json, rendered as it is.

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

export function HowToStartCoverLetterPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/how-to-start-a-cover-letter/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="how-to-start-a-cover-letter">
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
              {section.table ? (
                <figure className="ss-table-wrap">
                  <table>
                    <thead>
                      <tr>{section.table.columns.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row) => (
                        <tr key={row.cells.join("|")}>{row.cells.map((cell, i) => <td key={i}>{cell}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </figure>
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
              Once the opening names the job and proves it, two checks keep the rest honest: the{" "}
              <a href="/cover-letter-vs-job-description-match/">job-description match guide</a> shows how much
              of the posting's own wording made it into your letter, and{" "}
              <a href="/how-long-should-a-cover-letter-be/">how long a cover letter should be</a> sets the
              room your proof paragraphs have to fit in.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default HowToStartCoverLetterPage;
