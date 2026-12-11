// The /methodology/ page: how the checker scores a letter or email — what it
// reads, the five dimensions, and where judgment still matters. Same shell,
// type, measure and section system as /about/ and /pricing/; every word
// comes from content/methodology.json.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];

function SectionItems({ section }: { section: PageSection }) {
  const items = section.items ?? [];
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

export function MethodologyPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/methodology/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="methodology">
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
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default MethodologyPage;
