// The /how-long-should-a-cover-letter-be/ length guide: the short answer,
// why the 250–400 range holds, what fits in it, how to check the length and
// the signals the length is wrong. Same shell, type, measure and section
// system as /cover-letter-examples/ and /how-to-write-a-cover-letter/;
// every word comes from content/how-long-should-a-cover-letter-be.json.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { BodyText } from "@/components/site/BodyText";
import { SectionCards } from "@/components/site/SectionCards";
import { SectionImage } from "@/components/site/SectionImage";
import { SectionSteps } from "@/components/site/SectionSteps";
import { SectionTable } from "@/components/site/SectionTable";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

export function HowLongShouldCoverLetterBePage({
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
      <SiteHeader config={config} currentPath="/how-long-should-a-cover-letter-be/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="how-long-should-a-cover-letter-be">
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
              {section.steps?.length ? <SectionSteps section={section} /> : null}
              {section.items?.length ? <SectionCards section={section} /> : null}
              {section.image ? <SectionImage image={section.image} /> : null}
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

export default HowLongShouldCoverLetterBePage;
