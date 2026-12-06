// The contact page: the form is the first thing, and the aside answers the
// questions that don't need a message (billing, refunds, privacy).

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ContactForm } from "@/components/site/ContactForm";
import { InlineText } from "@/components/site/InlineText";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";

type Section = {
  id: string;
  title?: string;
  body?: string;
  items?: { title?: string; body?: string }[];
};

type PageContent = {
  title?: string;
  h1?: string;
  heroText?: string;
  description?: string;
  ctas?: { label: string; href: string; primary?: boolean }[];
  sections?: Section[];
  faq?: { question: string; answer: string }[];
};

export function ContactPage({ content, config, path }: { content: PageContent; config: SiteConfig; path?: string }) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  return (
    <>
      <SiteHeader config={config} currentPath={path ?? "/contact/"} />
      <main id="main">
        <section className="ss-section">
          <div className="ss-container">
            <h1>{content.h1 ?? content.title}</h1>
            {content.heroText ? <p className="ss-body"><InlineText text={content.heroText} /></p> : null}
            <div className="contact-grid">
              <div className="contact-card">
                <ContactForm t={t} />
              </div>
              <div className="contact-aside">
                {sections.map((section) => (
                  <div key={section.id} id={section.id} className="article-section">
                    {section.title ? <h2>{section.title}</h2> : null}
                    {section.body ? <p><InlineText text={section.body} /></p> : null}
                    {section.items?.length ? (
                      <ul>
                        {section.items.map((item) => (
                          <li key={item.title ?? item.body}>
                            {item.title ? <strong>{item.title}</strong> : null}
                            {item.title && item.body ? " — " : null}
                            {item.body ? <InlineText text={item.body} /> : null}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default ContactPage;
