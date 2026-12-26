import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { BodyText } from "@/components/site/BodyText";
import { SectionTable } from "@/components/site/SectionTable";
import type { NativeRouteProps } from "./registry";

/** The format guide: an annotated page layout, a block reference and the
 * final presentation check. All wording and links come from its approved copy. */
export default function CoverLetterFormatPage({ content, config, route }: NativeRouteProps) {
  const [layout, ...remaining] = content.sections;
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="about-hero ss-section" aria-labelledby="page-title">
          <div className="ss-container">
            <h1 id="page-title">{content.h1}</h1>
            <div className="ss-body"><BodyText text={content.heroText} /></div>
          </div>
        </section>
        {layout ? (
          <section className="ss-section" id={layout.id} aria-labelledby={`${layout.id}-title`}>
            <div className="ss-container">
              <h2 id={`${layout.id}-title`}>{layout.title}</h2>
              <BodyText text={layout.body} />
              {layout.items?.length ? (
                <ol className="ss-steps" aria-label={layout.title}>
                  {layout.items.map((item) => (
                    <li key={item.title}>
                      <div>
                        <h3>{item.title}</h3>
                        <BodyText text={item.body} />
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          </section>
        ) : null}
        {remaining.map((section) => (
          <section className="ss-section" id={section.id} key={section.id} aria-labelledby={`${section.id}-title`}>
            <div className="ss-container">
              <h2 id={`${section.id}-title`}>{section.title}</h2>
              <BodyText text={section.body} />
              <SectionTable section={section} />
              {section.items?.length ? (
                <div className="ss-cards">
                  {section.items.map((item) => (
                    <article className="ss-card" key={item.title}>
                      <h3>{item.title}</h3>
                      <BodyText text={item.body} />
                    </article>
                  ))}
                </div>
              ) : null}
            </div>
          </section>
        ))}
        {content.ctas.length ? (
          <section className="ss-section" aria-label="Related guides">
            <div className="ss-container about-ctas">
              {content.ctas.map((cta) => (
                <a key={cta.href} href={cta.href} className="text-link">
                  {cta.label}
                </a>
              ))}
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
