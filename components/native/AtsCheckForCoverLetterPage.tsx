// The /ats-check-for-cover-letter/ landing: the same checker as the home page,
// presented as a pre-send ATS screen with an editable example letter and its
// matching posting already loaded in the boxes, so the first press of check
// produces the itemized pass/fail report. Words come from
// content/ats-check-for-cover-letter.json and render as they are.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CheckTool } from "./CheckTool";
import { InlineText } from "@/components/site/InlineText";
import { BodyText } from "@/components/site/BodyText";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

// The preloaded example: an ordinary coordinator letter carrying the classic
// ATS failures (empty claims, duty language, short length) beside real
// strengths, so the first report shows passes and fails side by side.
const PRESET_LETTER = `Dear Hiring Manager,

I am applying for the Marketing Coordinator role at Brightline Media. I am a hard worker with a passion for digital marketing, and I believe I would be a great fit for your team.

In my current role I helped with social media campaigns and worked on our email newsletter. I was responsible for scheduling posts and reporting on engagement each month. I also use Google Analytics and Mailchimp.

Your posting mentions content calendars and campaign reporting, and I am a fast learner and a team player, so I am confident I could pick up anything else quickly.

I look forward to hearing from you.

Sincerely,
Alex Chen`;

const PRESET_JOB = `Marketing Coordinator. Brightline Media is looking for a marketing coordinator to run our content calendar, produce our weekly email newsletter, and report on campaign performance in Google Analytics. You will schedule social posts, work with Mailchimp, and write short campaign summaries for the team each month. We ask for one to two years of experience in a marketing role, clear writing, and comfort with reporting on engagement and growth.`;

export function AtsCheckForCoverLetterPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const renderSection = (section: PageSection) => (
    <section key={section.id} id={section.id} className="ss-section">
      <div className="ss-container">
        {section.title ? <h2>{section.title}</h2> : null}
        {section.body ? <BodyText text={section.body} /> : null}
        {section.steps?.length ? (
          <ol className="ss-steps">
            {section.steps.map((step) => (
              <li key={step.title}>
                <div>
                  <h3>{step.title}</h3>
                  <p><InlineText text={step.body} /></p>
                </div>
              </li>
            ))}
          </ol>
        ) : null}
        {section.items?.length ? (
          <div className="ss-cards">
            {section.items.map((item) => (
              <div key={item.title ?? item.body} className="card ss-card">
                {item.title ? <h3>{item.title}</h3> : null}
                {item.body ? <BodyText text={item.body} /> : null}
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
      <SiteHeader config={config} currentPath="/ats-check-for-cover-letter/" />
      <main id="main">
        <article>
          <section className="hero field-band">
            <div className="ss-container hero-inner">
              <div className="hero-head">
                <h1>{content.h1 ?? content.title}</h1>
              </div>
              {content.heroText ? <p className="hero-lede"><InlineText text={content.heroText} /></p> : null}
              <div className="hero-tool">
                <CheckTool
                  t={t}
                  requireJob
                  salesLive={config.publicSalesAllowed !== false}
                  preset={{ draft: PRESET_LETTER, job: PRESET_JOB }}
                />
                {content.ctas?.[0] ? (
                  <p className="hero-aside-link">
                    <a href="#check">{content.ctas[0].label}</a>
                  </p>
                ) : null}
              </div>
            </div>
          </section>
          {/* The body copy and the answer live below the tool, as on the
              sibling checking pages. */}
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
                The engine behind this page runs on three surfaces. The{" "}
                <a href="/cover-letter-checker-ats/">ATS cover letter checker</a> explains how screening systems
                parse an application and what formatting survives them, and the <a href="/email-checker/">email
                checker</a> grades the subject line, greeting and structure an inbox demands when you apply by
                email instead of attaching a letter. For the full line-by-line pass with the before/after score
                on every recheck, the <a href="/">free cover letter checker</a> on the home page scores the same
                letter against the same posting.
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

export default AtsCheckForCoverLetterPage;
