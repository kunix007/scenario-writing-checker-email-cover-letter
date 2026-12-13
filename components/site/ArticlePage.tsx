// A legal page's body: the approved copy as an article. Privacy, terms and
// refunds are the same kind of page — one reading column, sections in the
// copy's order, the copy's own links inline — so they share this layout and
// carry only their route-specific wrapper.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/site/InlineText";
import { SectionTable } from "@/components/site/SectionTable";
import type { PageContent, PageSection } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

export function ArticlePage({
  content,
  config,
  path,
}: {
  content: PageContent;
  config: SiteConfig;
  path: string;
}) {
  return (
    <>
      <SiteHeader config={config} currentPath={path} />
      <main id="main">
        <section className="article-head ss-section">
          <div className="ss-container">
            <h1>{content.h1}</h1>
            {content.heroText ? <p className="article-lede">{content.heroText}</p> : null}
          </div>
        </section>
        {(content.sections ?? []).map((section: PageSection) => (
          <section key={section.id} id={section.id} className="ss-section">
            <div className="ss-container article-body">
              <h2>{section.title}</h2>
              {section.body ? <p className="ss-body"><InlineText text={section.body} /></p> : null}
              <SectionTable section={section} />
              {section.items?.length ? (
                <div className="article-items">
                  {section.items.map((item) => (
                    <div key={item.title} className="article-item">
                      <p className="article-item-title">{item.title}</p>
                      <p><InlineText text={item.body} /></p>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </section>
        ))}
        {content.ctas?.length ? (
          <section className="article-related ss-section">
            <div className="ss-container">
              {content.ctas.map((cta) => (
                <a key={cta.href} className="text-link" href={cta.href}>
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
