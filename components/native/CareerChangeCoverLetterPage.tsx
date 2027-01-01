// The /career-change-cover-letter/ landing: the same checker as the home
// page, preset with a career-change example letter and its matching job
// description, above the approved copy for this page. Words come from
// content/career-change-cover-letter.json and render as they are.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CheckTool } from "./CheckTool";
import { InlineText } from "@/components/site/InlineText";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

// The preloaded example the annotated copy below walks line by line:
// Sam Rivera's switch from retail management to customer success.
const PRESET_DRAFT = `After seven years running a retail floor where retention and escalation were daily work, I'm applying for the Customer Success Manager role at Brightline Software.

I rebuilt the onboarding schedule for new staff, cutting first-year turnover from 34% to 19%. When the loyalty program stalled, I retrained the floor team on it, and repeat purchases rose 12% in six months. I handled 60+ customer escalations a week and closed 92% of them myself.

I'm moving to customer success because keeping customers through problems — not despite them — is the part of the job I'd do for free. Brightline's focus on mid-market onboarding is exactly where I've spent my career.

My resume has the detail; I'd welcome twenty minutes to talk about how Harbor & Main's playbook maps to Brightline's renewals.

Sincerely,
Sam Rivera`;

const PRESET_JOB = `Customer Success Manager — Brightline Software. We are looking for a customer success manager to own onboarding for our mid-market accounts, guide new customers through their first ninety days, and reduce churn. You will run onboarding programmes, handle customer escalations before they become cancellations, and work with the renewals team to keep accounts healthy. We value experience turning at-risk customers into renewals, calm escalation handling, and results you can put a number on.`;

// The copy's tool-page closing section renders once, at the end, by this id;
// every other section stays in the body in the copy's own order.
const CLOSING_SECTION_ID = "score-your-draft";

export function CareerChangeCoverLetterPage({
  content,
  config,
}: {
  content: PageContent;
  config: SiteConfig;
}) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const bodySections = sections.filter((s) => s.id !== CLOSING_SECTION_ID);
  const closing = sections.find((s) => s.id === CLOSING_SECTION_ID);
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
      <SiteHeader config={config} currentPath="/career-change-cover-letter/" />
      <main id="main">
        <article>
        <section className="hero field-band">
          <div className="ss-container hero-inner">
            <div className="hero-head">
              <h1>{content.h1 ?? content.title}</h1>
            </div>
            {content.heroText ? <p className="hero-lede"><InlineText text={content.heroText} /></p> : null}
            <div className="hero-tool">
              <span id="checker" className="ss-anchor" aria-hidden="true" />
              <CheckTool
                t={t}
                requireJob={true}
                salesLive={config.publicSalesAllowed !== false}
                preset={{ draft: PRESET_DRAFT, job: PRESET_JOB }}
              />
              {content.ctas?.[0] ? (
                <p className="hero-aside-link">
                  <a href="#checker">{content.ctas[0].label}</a>
                </p>
              ) : null}
            </div>
          </div>
        </section>
        {/* Every content section in the copy's own order, the questions late,
            then the tool-page closing section once by its stable id. */}
        {bodySections.map(renderSection)}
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
        {closing ? renderSection(closing) : null}
        <section className="ss-closing field-band">
          <div className="ss-container ss-closing-inner">
            <h2>{content.ctas?.[0]?.label ?? t.checkReady}</h2>
            <a className="btn btn-primary" href="#checker">{content.ctas?.[0]?.label ?? t.checkReady}</a>
            {content.ctas?.[1] ? (
              <p className="hero-aside-link">
                <a href={content.ctas[1].href}>{content.ctas[1].label}</a>
              </p>
            ) : null}
          </div>
        </section>
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default CareerChangeCoverLetterPage;
