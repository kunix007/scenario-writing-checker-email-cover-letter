// The about page: what the checker is, how a check runs and what it scores —
// the page a visitor reads before pasting a draft. Same shell, type and
// section system as /pricing/; every word comes from content/about.json.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { BodyText } from "@/components/site/BodyText";
import { SectionTable } from "@/components/site/SectionTable";
import type { PageContent, PageImage, PageSection, SiteConfig } from "@/lib/content";
import imageManifest from "@/lib/image-manifest.json";

type ManifestEntry = { width: number; height: number; variants: { src: string; width: number; format: string }[] };
const manifest = imageManifest as Record<string, ManifestEntry>;
const PICTURE_SIZES = "(min-width: 760px) 660px, calc(100vw - 48px)";

/** A section's photograph from the plan's asset manifest: avif/webp variants
 *  with the original jpg as fallback, sized to the reading measure. Exported
 *  for the other article pages that render section images. */
export function SectionImage({ image }: { image: PageImage }) {
  const entry = manifest[image.src];
  if (!entry) return null;
  const srcSet = (format: string) =>
    entry.variants
      .filter((variant) => variant.format === format)
      .map((variant) => `${variant.src} ${variant.width}w`)
      .join(", ");
  return (
    <figure className="about-figure">
      <picture>
        {srcSet("avif") ? <source type="image/avif" srcSet={srcSet("avif")} sizes={PICTURE_SIZES} /> : null}
        {srcSet("webp") ? <source type="image/webp" srcSet={srcSet("webp")} sizes={PICTURE_SIZES} /> : null}
        <img src={image.src} alt={image.alt} width={entry.width} height={entry.height} loading="lazy" decoding="async" />
      </picture>
      {image.caption ? <figcaption>{image.caption}</figcaption> : null}
    </figure>
  );
}

type SectionItem = NonNullable<PageSection["items"]>[number];

/** The sample report's findings arrive one per line; keep each its own item. */
function Findings({ body }: { body: string }) {
  const lines = body.split("\n").filter((line) => line.trim().length > 0);
  return (
    <ul className="about-findings">
      {lines.map((line) => {
        // Each finding is "Label — explanation": set the label in bold so the
        // list scans as label + evidence pairs.
        const cut = line.indexOf(" — ");
        return (
          <li key={line.slice(0, 24)}>
            {cut > 0 ? (
              <>
                <strong>{line.slice(0, cut)}</strong>
                <InlineText text={line.slice(cut)} />
              </>
            ) : (
              <InlineText text={line} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function SectionItems({ section }: { section: PageSection }) {
  const items = section.items ?? [];
  return (
    <div className="ss-cards">
      {items.map((item: SectionItem) => (
        <div key={item.title} className="ss-card">
          <h3>{item.title}</h3>
          {item.body.includes("\n") ? (
            <Findings body={item.body} />
          ) : (
            <p>
              <InlineText text={item.body} />
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

export function AboutPage({ content, config, path }: { content: PageContent; config: SiteConfig; path?: string }) {
  const sections: PageSection[] = content.sections ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath={path ?? "/about/"} />
      <main id="main" className="about-page">
        <section className="ss-section" id="about">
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
              {section.body ? <BodyText text={section.body} /> : null}
              {section.table ? <SectionTable section={section} /> : null}
              {section.image ? <SectionImage image={section.image} /> : null}
              {section.items?.length ? (
                section.id === "sample-report" ? (
                  <figure className="about-report">
                    <SectionItems section={section} />
                    <figcaption>The checker&rsquo;s output on one draft: the first check, then the re-check after the fixes.</figcaption>
                  </figure>
                ) : (
                  <SectionItems section={section} />
                )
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
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default AboutPage;
