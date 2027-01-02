// The /student-cover-letter-sample/ landing: an editable student letter with
// no work history, preloaded into the same checker as the home page so the
// visitor sees the itemized report immediately and can swap in their own
// facts. Words come from content/student-cover-letter-sample.json.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CheckTool } from "./CheckTool";
import { InlineText } from "@/components/site/InlineText";
import { BodyText } from "@/components/site/BodyText";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

// The preloaded student example: coursework and a campus project carrying
// real numbers, so the report shows what counts as experience with no jobs.
const PRESET_LETTER = `Dear Ms. Laurent,

The Marketing Assistant posting at Riverbend Press caught my eye for a simple reason: you need someone to grow the newsletter, and I have grown one. As editor of my university's Sustainability Society newsletter, I took it from 300 to 1,400 subscribers in a year by switching to a fortnightly format and running a sign-up drive at five campus events.

The posting mentions Canva and basic analytics. I have designed every issue of that newsletter in Canva for two years, and I track open rates monthly — our last issue opened at 41%.

I am a second-year Communications student, graduating next spring, and I can work 15 hours a week during term. I would love to bring the same growth to Riverbend's list.

Best regards,
Nadia Osei`;

const PRESET_JOB = `Marketing Assistant (part-time). Riverbend Press is looking for a marketing assistant to grow our newsletter and social channels. You will write and design the fortnightly newsletter in Canva, track open rates and basic analytics, and run sign-up campaigns at events. We ask for clear writing, familiarity with Canva, and 15 hours a week during term; students welcome.`;

export function StudentCoverLetterSamplePage({ content, config }: { content: PageContent; config: SiteConfig }) {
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
      <SiteHeader config={config} currentPath="/student-cover-letter-sample/" />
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
                More worked letters live one click away: the <a href="/cover-letter-examples/">cover letter
                examples</a> hub organises samples by job title, and the{" "}
                <a href="/good-cover-letter-examples/">good cover letter examples</a> page annotates four
                letters by situation — with a referral, without one, changing careers, and applying with no
                experience at all. If you would rather build from structure than from a finished letter, the{" "}
                <a href="/cover-letter-templates/">cover letter templates</a> page gives the annotated skeleton
                this student cover letter sample follows. When your own draft is ready, the{" "}
                <a href="/">free checker</a> scores it line by line before you send.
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

export default StudentCoverLetterSamplePage;
