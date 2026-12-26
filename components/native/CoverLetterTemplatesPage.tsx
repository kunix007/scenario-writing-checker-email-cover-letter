// The /cover-letter-templates/ page: the annotated five-paragraph skeleton,
// how to adapt it to each situation, and why the shape works. Same shell,
// type, measure and section system as /cover-letter-examples/; every word
// comes from content/cover-letter-templates.json.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { SectionCards } from "@/components/site/SectionCards";
import { SectionImage } from "@/components/site/SectionImage";
import { SectionSteps } from "@/components/site/SectionSteps";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

export function CoverLetterTemplatesPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/cover-letter-templates/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="cover-letter-templates">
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
        <section id="related" className="ss-section">
          <div className="ss-container">
            <p className="ss-body">
              A template hands you the frame; the words still have to earn the interview. See the frame
              applied in full: the annotated <a href="/cover-letter-examples/">cover letter examples</a>{" "}
              mark the exact sentences that lose points in five finished letters, and the{" "}
              <a href="/how-to-write-a-cover-letter/">step-by-step guide to writing a cover letter</a>{" "}
              explains what each paragraph is for before you fill it in.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default CoverLetterTemplatesPage;
