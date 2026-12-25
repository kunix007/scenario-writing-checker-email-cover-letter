// The /cover-letter-checklist/ guide: the 15-point pre-send checklist, the
// evidence and tailoring sections, the worked example with its editable
// sample draft, and the self-check loop. Same shell, type, palette and
// section system as /cover-letter-examples/ and /how-to-write-a-cover-letter/;
// every word comes from content/cover-letter-checklist.json.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { Section } from "@/components/Layout";
import { BodyText } from "@/components/site/BodyText";
import { ChecksGallery, WorkedExample } from "./ChecklistSections";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

function ProseSection({ section }: { section: PageSection }) {
  return (
    <Section id={section.id} title={section.title}>
      {section.body ? <BodyText text={section.body} /> : null}
    </Section>
  );
}

export function CoverLetterChecklistPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const sections: PageSection[] = content.sections ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath="/cover-letter-checklist/" />
      <main id="main" className="about-page">
        <section className="ss-section" id="cover-letter-checklist">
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
        {sections.map((section) => {
          if (section.id === "the-15-checks") return <ChecksGallery key={section.id} section={section} />;
          if (section.id === "worked-example") return <WorkedExample key={section.id} section={section} />;
          return <ProseSection key={section.id} section={section} />;
        })}
        <Section id="related" title="Related pages">
          <p>
            Still writing the draft? Follow the step-by-step{" "}
            <a href="/how-to-write-a-cover-letter/">cover letter writing guide</a>, and compare finished letters
            in the <a href="/cover-letter-examples/">annotated cover letter examples</a>. For keyword and
            posting-match wording, read the{" "}
            <a href="/cover-letter-checker-ats/">ATS cover letter checker guide</a> before you run this checklist.
          </p>
        </Section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default CoverLetterChecklistPage;
