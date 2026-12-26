// The /how-to-write-a-cover-letter/ guide: the seven steps, the paragraph
// map, the classic mistakes, three ready-to-adapt templates, tailoring,
// length and the self-check. Same shell, type, measure and section system as
// /cover-letter-examples/ and /methodology/; every word comes from
// content/how-to-write-a-cover-letter.json. The templates render from
// lib/templates.ts — the same source the checker on / loads when opened as
// /?template=<id>#check, so a template is directly usable in the tool.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { BodyText } from "@/components/site/BodyText";
import { SectionImage } from "@/components/site/SectionImage";
import { SectionSteps } from "@/components/site/SectionSteps";
import { TEMPLATES } from "@/lib/templates";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];

function SectionTable({ table }: { table: NonNullable<PageSection["table"]> }) {
  return (
    <figure className="ss-table-wrap">
      <table>
        <thead>
          <tr>{table.columns.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row.cells.join("|")}>{row.cells.map((cell, i) => <td key={i}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** The three template cards: full letter, then the link that loads it into the checker. */
function TemplateCards() {
  return (
    <div className="ss-cards">
      {TEMPLATES.map((tpl) => (
        <div key={tpl.id} className="ss-card">
          <h3>{tpl.label}</h3>
          <BodyText text={tpl.when} className="ss-card-body" />
          <pre className="template-letter">{tpl.text}</pre>
          <p className="template-cta">
            <a href={`/?template=${tpl.id}#check`}>Open this template in the checker</a>
          </p>
        </div>
      ))}
    </div>
  );
}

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

export function HowToWriteCoverLetterPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/how-to-write-a-cover-letter/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="how-to-write-a-cover-letter">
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
              {section.id === "templates" ? <TemplateCards /> : null}
              {section.table ? <SectionTable table={section.table} /> : null}
              {section.items?.length ? <SectionItems section={section} /> : null}
              {section.steps?.length ? <SectionSteps section={section} /> : null}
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
              See these steps applied to finished letters: the annotated{" "}
              <a href="/cover-letter-examples/">cover letter examples</a> mark the exact sentences that lose
              points in five full letters. When your draft goes out as an application email, run it through
              the <a href="/email-checker/">email checker</a> before you send. And once the draft mirrors the
              posting's own words, the{" "}
              <a href="/cover-letter-vs-job-description-match/">job-description match guide</a> shows how to
              check the match the way a recruiter reads it.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default HowToWriteCoverLetterPage;
