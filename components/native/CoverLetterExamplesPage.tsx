// The /cover-letter-examples/ page: worked cover letter examples, each one
// annotated with the sentences that lose points. Same shell, type, measure
// and section system as /methodology/ and /about/; every word comes from
// content/cover-letter-examples.json. Letters and before/after pairs are
// split on line breaks into paragraphs; everything else uses the shared
// ss-cards grid.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { SectionTable } from "@/components/site/SectionTable";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];

function Paragraphs({ text }: { text: string }) {
  const paragraphs = text.split("\n").filter((line) => line.trim().length > 0);
  return (
    <>
      {paragraphs.map((line, i) => (
        <p key={i}>
          <InlineText text={line} />
        </p>
      ))}
    </>
  );
}

/** The sample letters: each one its own figure, numbered in the caption. */
function Letters({ section }: { section: PageSection }) {
  const items = section.items ?? [];
  return (
    <>
      {items.map((item: SectionItem, i: number) => (
        <figure key={item.title} className="letter-figure">
          <div className="ss-card">
            <h3>{item.title}</h3>
            <Paragraphs text={item.body ?? ""} />
          </div>
          <figcaption>Sample {i + 1} of {items.length}</figcaption>
        </figure>
      ))}
    </>
  );
}

/** Sections whose items read best as a table: role / annotation. */
const ITEM_TABLES: Record<string, [string, string]> = {
  "losing-sentences": ["Sample", "What loses points, and why"],
  "common-mistakes": ["Mistake", "Why it costs points"],
};

function ItemsTable({ section, columns }: { section: PageSection; columns: [string, string] }) {
  const items = section.items ?? [];
  return (
    <div className="ss-table-wrap">
      <table>
        <thead>
          <tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
        </thead>
        <tbody>
          {items.map((item: SectionItem) => (
            <tr key={item.title}>
              <th scope="row">{item.title}</th>
              <td><InlineText text={item.body} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CoverLetterExamplesPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/cover-letter-examples/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="cover-letter-examples">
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
              {section.id === "examples" && section.body ? (
                <div className="ss-body" data-aside="">
                  <div className="ss-flow">
                    <p><InlineText text={section.body} /></p>
                  </div>
                  <aside className="ss-flow examples-index">
                    <div className="ss-card">
                      <h3>The five samples</h3>
                      <ol>
                        {(section.items ?? []).map((item: SectionItem) => (
                          <li key={item.title}>{item.title}</li>
                        ))}
                      </ol>
                    </div>
                  </aside>
                </div>
              ) : section.body ? (
                <p className="ss-body">
                  <InlineText text={section.body} />
                </p>
              ) : null}
              {section.table ? <SectionTable section={section} /> : null}
              {section.id === "examples" ? <Letters section={section} /> : null}
              {ITEM_TABLES[section.id ?? ""] ? (
                <ItemsTable section={section} columns={ITEM_TABLES[section.id ?? ""]} />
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
              Reading finished letters shows the standard; writing yours meets it. The{" "}
              <a href="/how-to-write-a-cover-letter/">step-by-step guide to writing a cover letter</a>{" "}
              walks through each part of the letter, then hands the finished draft to the free checker. For a
              sample picked by your situation rather than your job title — a referral, a career change, no
              experience — the{" "}
              <a href="/good-cover-letter-examples/">annotated good cover letter examples</a> explain what
              makes each one work. If you are changing careers, the{" "}
              <a href="/career-change-cover-letter/">career change cover letter example</a> opens already
              written and loaded in the free checker, ready to edit and rescore against the job description.
              And for a hospital application, the{" "}
              <a href="/nursing-cover-letter-examples/">nursing cover letter examples</a> annotate a full
              registered-nurse letter and load it into the same free checker.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default CoverLetterExamplesPage;
