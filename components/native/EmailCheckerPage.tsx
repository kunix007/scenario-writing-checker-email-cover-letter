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
  const renderSection = (section: PageSection) => (
    <section key={section.id} id={section.id} className="ss-section">
      <div className="ss-container">
        {section.anchors?.map((anchor) => (
          <span key={anchor} id={anchor} className="ss-anchor" aria-hidden="true" />
        ))}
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
      </div>
    </section>
  );
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/email-checker/" />
      <main id="main">
        <article>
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
        {/* The growth brief sets the order: every content section in the copy's
            own order first, the questions late, the page closing back at the tool. */}
        {sections.map(renderSection)}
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
              The letter attached to that application email gets scored by the same checks. For hospital
              applications, the annotated <a href="/nursing-cover-letter-examples/">nursing cover letter
              examples</a> pair a full registered-nurse letter with the free browser checker, so both
              documents pass before you send.
            </p>
          </div>
        </section>
        <section className="ss-closing field-band">
          <div className="ss-container ss-closing-inner">
            <h2>{content.ctas?.[0]?.label ?? t.checkReady}</h2>
            <a className="btn btn-primary" href="#check">{content.ctas?.[0]?.label ?? t.checkReady}</a>
          </div>
        </section>
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default EmailCheckerPage;
