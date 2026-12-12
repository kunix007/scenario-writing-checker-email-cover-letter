// The /email-checker/ landing: the same checker as the home page, presented
// for the application email alone, above the approved copy for this page.
// Words come from content/email-checker.json and render as they are.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CheckTool } from "./CheckTool";
import { InlineText } from "@/components/site/InlineText";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

export function EmailCheckerPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/email-checker/" />
      <main id="main">
        <section className="hero field-band">
          <div className="ss-container hero-inner">
            <div className="hero-head">
              <h1>{content.h1 ?? content.title}</h1>
            </div>
            {content.heroText ? <p className="hero-lede"><InlineText text={content.heroText} /></p> : null}
            <div className="hero-tool">
              <CheckTool t={t} requireJob={false} salesLive={config.publicSalesAllowed !== false} />
              {content.ctas?.[0] ? (
                <p className="hero-aside-link">
                  <a href="#check">{content.ctas[0].label}</a>
                </p>
              ) : null}
            </div>
          </div>
        </section>
        {sections.map((section: PageSection) => (
          <section key={section.id} id={section.id} className="ss-section">
            <div className="ss-container">
              {section.title ? <h2>{section.title}</h2> : null}
              {section.body ? <p className="ss-body"><InlineText text={section.body} /></p> : null}
              {section.items?.length ? (
                <div className="ss-cards">
                  {section.items.map((item) => (
                    <div key={item.title ?? item.body} className="card ss-card">
                      {item.title ? <h3>{item.title}</h3> : null}
                      {item.body ? <p><InlineText text={item.body} /></p> : null}
                    </div>
                  ))}
                </div>
              ) : null}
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
                    <p><InlineText text={item.answer} /></p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        ) : null}
        <section id="related" className="ss-section">
          <div className="ss-container">
            <p className="ss-body">
              Still writing the letter itself? The{" "}
              <a href="/how-to-write-a-cover-letter/">step-by-step guide to writing a cover letter</a>{" "}
              takes you from salutation to closing, then sends you back here to check the finished draft.
            </p>
          </div>
        </section>
        <section className="ss-closing field-band">
          <div className="ss-container ss-closing-inner">
            <h2>{content.ctas?.[0]?.label ?? t.checkReady}</h2>
            <a className="btn btn-primary" href="#check">{content.ctas?.[0]?.label ?? t.checkReady}</a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default EmailCheckerPage;
