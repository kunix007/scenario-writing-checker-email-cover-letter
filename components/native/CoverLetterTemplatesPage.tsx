// The /cover-letter-templates/ page: two copyable cover letter templates
// (a generic professional letter and a short application email), the
// five-paragraph skeleton, the four adaptation moves and the shape rationale.
// Same shell, type, measure and section system as /cover-letter-examples/;
// every word comes from content/cover-letter-templates.json. Each template
// item's body is the letter (kept as its own pre block so the line breaks
// read as a letter) followed by the "Keep as written:" annotation; the split
// here is also what the copy button copies — the letter, never the
// annotation — and each card closes with the cta back to the free checker.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { CopyTemplateButton } from "@/components/site/CopyTemplateButton";
import { SectionImage } from "@/components/native/AboutPage";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];

/** Sections whose items render as copyable template cards (letter + note + checker CTA). */
const TEMPLATE_SECTIONS = new Set(["copy-this-letter", "email-template"]);

/** The NOTE_MARKER line: what follows it is the annotation, not the letter. */
const NOTE_MARKER = "\n\nKeep as written:";

/** One copyable template card: letter, copy button, note, then the cta back to the checker. */
function TemplateCards({ section }: { section: PageSection }) {
  const items = section.items ?? [];
  return (
    <div className="ss-cards" data-columns="1">
      {items.map((item: SectionItem) => {
        const body = item.body ?? "";
        const cut = body.indexOf(NOTE_MARKER);
        const letter = cut >= 0 ? body.slice(0, cut) : body;
        const note = cut >= 0 ? body.slice(cut + 2) : "";
        return (
          <div key={item.title} className="ss-card">
            <h3>{item.title}</h3>
            <CopyTemplateButton text={letter} label="Copy template" />
            <pre className="template-letter">{letter}</pre>
            {note ? (
              <p className="template-note">
                <InlineText text={note} />
              </p>
            ) : null}
            {item.cta?.href ? (
              <p className="template-cta">
                <a href={item.cta.href}>{item.cta.label}</a>
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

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
              {TEMPLATE_SECTIONS.has(section.id) ? <TemplateCards section={section} /> : null}
              {section.image ? <SectionImage image={section.image} /> : null}
              {section.steps?.length ? (
                <ol className="ss-steps">
                  {section.steps.map((step) => (
                    <li key={step.title}>
                      <h3>{step.title}</h3>
                      <p>
                        <InlineText text={step.body} />
                      </p>
                    </li>
                  ))}
                </ol>
              ) : null}
              {section.items?.length && !TEMPLATE_SECTIONS.has(section.id) ? (
                <div className="article-items">
                  {section.items.map((item: SectionItem) => (
                    <div key={item.title} className="article-item">
                      <h3>{item.title}</h3>
                      <p>
                        <InlineText text={item.body ?? ""} />
                      </p>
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
              explains what each paragraph is for before you fill it in. For a letter that switches fields, the{" "}
              <a href="/career-change-cover-letter/">career change cover letter example</a> applies this
              template to a real transition inside the free checker, so you can edit it and rescore as you go.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default CoverLetterTemplatesPage;
