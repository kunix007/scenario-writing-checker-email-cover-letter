// The /how-to-write-a-cover-letter/ guide: the seven steps, the classic
// mistakes and the send-it self-check, written for the reader who is still
// drafting. Same shell, type, measure and section system as
// /cover-letter-examples/ and /methodology/; every word comes from
// content/how-to-write-a-cover-letter.json. The mistakes' before/after
// bodies are split on line breaks into paragraphs; everything else uses the
// shared ss-cards grid.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];

/** Sections whose item bodies are multi-line before/after pairs. */
const LONG_FORM = new Set(["step-5"]);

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

function SectionItems({ section }: { section: PageSection }) {
  const items = section.items ?? [];
  if (LONG_FORM.has(section.id ?? "")) {
    return (
      <>
        {items.map((item: SectionItem) => (
          <div key={item.title} className="ss-cards">
            <div className="ss-card">
              <h3>{item.title}</h3>
              <Paragraphs text={item.body ?? ""} />
            </div>
          </div>
        ))}
      </>
    );
  }
  return (
    <div className="ss-cards">
      {items.map((item: SectionItem) => (
        <div key={item.title} className="ss-card">
          <h3>{item.title}</h3>
          <p>
            <InlineText text={item.body} />
          </p>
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
              {section.title ? <h2>{section.title}</h2> : null}
              {section.body ? (
                <p className="ss-body">
                  <InlineText text={section.body} />
                </p>
              ) : null}
              {section.items?.length ? <SectionItems section={section} /> : null}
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
              the <a href="/email-checker/">email checker</a> before you send.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default HowToWriteCoverLetterPage;
