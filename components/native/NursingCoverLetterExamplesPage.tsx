// The /nursing-cover-letter-examples/ landing: the same checker as the home
// page, preset with the registered-nurse letter the approved copy annotates
// line by line. Words come from content/nursing-cover-letter-examples.json
// and render as they are.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CheckTool } from "./CheckTool";
import { InlineText } from "@/components/site/InlineText";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

// The preloaded example the annotated copy below walks line by line:
// Dana Reyes's med-surg RN letter for Riverside Community Hospital.
const PRESET_DRAFT = `Dear Ms. Alvarez,

I am applying for the Registered Nurse position on your 32-bed Medical-Surgical unit at Riverside Community Hospital. Your posting asks for an RN with strong post-operative monitoring experience, and the past two years on the med-surg floor at Grant Medical Center have been exactly that.

I hold an active, unrestricted RN license in Ohio, along with current BLS and ACLS certification.

On my current unit I co-led a fall-prevention project that cut our fall rate from 4.2 to 2.1 per 1,000 patient-days over eight months. Last spring I identified a post-operative patient whose early-warning score had climbed across two shifts, escalated to the rapid response team, and the patient was transferred to the ICU before any arrest occurred. I have also precepted two new graduates through unit orientation, both now practising independently.

Your posting mentions the unit's journey toward magnet designation and its shared-governance council. I served two years as the evidence-based practice representative on my current unit's council, where I helped introduce a nurse-driven mobility protocol now used house-wide — work I could pick up on your unit from the first week.

I would welcome the chance to talk about how my post-operative experience and council background fit your unit. Thank you for your time and consideration.

Sincerely,
Dana Reyes, RN`;

const PRESET_JOB = `Registered Nurse — Medical-Surgical Unit (32 beds), Riverside Community Hospital. We are seeking a Registered Nurse for our 32-bed Medical-Surgical unit. Requirements: current unrestricted Ohio RN license; current BLS and ACLS certification; strong post-operative monitoring experience. Preferred: experience leading fall-prevention or evidence-based practice work, preceptorship, and participation in a shared-governance or unit council. Our medical-surgical team is on a journey toward magnet designation, and every nurse serves on the unit's shared-governance council. Schedule: three 12-hour shifts per week, rotating weekends.`;

// The copy's tool-page closing section renders once, at the end, by this id;
// every other section stays in the body in the copy's own order.
const CLOSING_SECTION_ID = "score-your-draft";

// The copy names these sibling pages as bare paths in its prose; render them
// as real, readable links where the reader needs them — never as raw paths.
const LINK_PATHS: Record<string, string> = {
  "/cover-letter-examples/": "cover letter examples",
  "/how-to-write-a-cover-letter/": "how to write a cover letter",
};

export function NursingCoverLetterExamplesPage({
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
        {section.body ? (
          <p className="ss-body">
            <InlineText text={section.body} linkPaths={LINK_PATHS} />
          </p>
        ) : null}
        {section.items?.length ? (
          <div className="ss-cards">
            {section.items.map((item) => (
              <div key={item.title ?? item.body} className="card ss-card">
                {item.title ? <h3>{item.title}</h3> : null}
                {item.body ? (
                  <p>
                    <InlineText text={item.body} linkPaths={LINK_PATHS} />
                  </p>
                ) : null}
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
      <SiteHeader config={config} currentPath="/nursing-cover-letter-examples/" />
      <main id="main">
        <article>
        <section className="hero field-band">
          <div className="ss-container hero-inner">
            <div className="hero-head">
              <h1>{content.h1 ?? content.title}</h1>
            </div>
            {content.heroText ? (
              <p className="hero-lede">
                <InlineText text={content.heroText} linkPaths={LINK_PATHS} />
              </p>
            ) : null}
            <div className="hero-tool">
              <span id="checker" className="ss-anchor" aria-hidden="true" />
              <span id="check" className="ss-anchor" aria-hidden="true" />
              <CheckTool
                t={t}
                requireJob={true}
                salesLive={config.publicSalesAllowed !== false}
                preset={{ draft: PRESET_DRAFT, job: PRESET_JOB }}
              />
              {content.ctas?.length ? (
                <p className="hero-aside-link">
                  <a href="#checker">{content.ctas[0].label}</a>
                  {content.ctas.slice(1).map((cta) => (
                    <span key={cta.href}>
                      {" · "}
                      <a href={cta.href}>{cta.label}</a>
                    </span>
                  ))}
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
                    <p>
                      <InlineText text={item.answer} linkPaths={LINK_PATHS} />
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        ) : null}
        {closing ? renderSection(closing) : null}
        <section className="ss-closing field-band">
          <div className="ss-container ss-closing-inner">
            <h2>{t.checkFree}</h2>
            <a className="btn btn-primary" href="#check">{t.checkFree}</a>
          </div>
        </section>
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default NursingCoverLetterExamplesPage;
