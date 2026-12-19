// The pricing page: tiers side by side, one comparison table, the FAQ.
// Every paid tier's call to action is its checkout link: the Worker's
// /api/pay/checkout opens the provider's hosted page for that tier's price.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ConversionProof } from "@/components/site/ConversionProof";
import { InlineText } from "@/components/site/InlineText";
import { uiStringsFor } from "@/lib/ui-strings";
import { PlanCheckoutCta, AllowanceCell } from "@/components/native/PayGate";
import { RestorePurchase } from "@/components/native/RestorePurchase";
import type { PageContent, PageSection, SiteConfig } from "@/lib/content";

/** The paid column of the comparison table, from the pricing contract. */
const PRO_FACTS: Record<string, string> = {
  "Checks without signing in": "2 a day",
  "Full AI checks a month": "120",
  "Score movement on re-checks": "Score moves after each edit",
  "First month price": "$1.95 (new customers)",
  "Billing": "Month to month, or $90 a year",
};

export function PricingPage({ content, config, path }: { content: PageContent; config: SiteConfig; path?: string }) {
  const t = uiStringsFor(config.language ?? "en");
  const sections: PageSection[] = content.sections ?? [];
  const plansSection = sections.find((s) => s.id === "plans");
  const plans = plansSection?.items ?? [];
  const compare = sections.find((s) => s.id === "compare") ?? sections.find((s) => s.id === "comparison");
  const faq = content.faq ?? [];
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader config={config} currentPath={path ?? "/pricing/"} />
      <main id="main">
        <section className="ss-section" id="plans">
          <div className="ss-container">
            <h1>{content.h1 ?? content.title}</h1>
            {plansSection?.title ? <h2>{plansSection.title}</h2> : null}
            {plansSection?.body ? (
              <p className="ss-body price-refund">
                <InlineText text={plansSection.body} />
              </p>
            ) : null}
            <div className="price-tiers">
              {plans.map((plan, i) => (
                <div key={plan.title ?? i} className={`price-tier${plan.featured ? " price-tier-featured" : ""}`}>
                  {plan.badge ? <p className="price-badge">{plan.badge}</p> : null}
                  <h3>{plan.title}</h3>
                  {plan.price ? (
                    <p className="price-line">
                      <span className="price-amount">{plan.price}</span>
                      {plan.priceStrike ? <s className="price-strike">{plan.priceStrike}</s> : null}
                      {plan.priceNote ? <span className="price-note">{plan.priceNote}</span> : null}
                    </p>
                  ) : null}
                  {plan.pricePer ? <p className="price-per">{plan.pricePer}</p> : null}
                  {plan.body ? <p><InlineText text={plan.body} /></p> : null}
                  {plan.priceTerms ? <p className="price-terms">{plan.priceTerms}</p> : null}
                  {plan.cta ? <PlanCheckoutCta cta={plan.cta} note={t.ctaComingSoon} /> : null}
                </div>
              ))}
            </div>
            {/* Where a subscriber manages or cancels: the same place the FAQ
                and the terms name. Visible signed out too — a buyer must be
                able to find cancellation without signing in first. */}
            <p className="price-manage">
              <a href="/api/pay/portal" data-shipsite-billing-portal>
                Already on Pro? Manage or cancel your subscription
              </a>
            </p>
            {/* Guest buyers: a guest checkout creates no account, so the
                restore path is signing in — the Worker matches the
                Google-verified email to the paid order server-side. */}
            <RestorePurchase
              label="Paid as a guest? Sign in to restore your purchase"
              note="Restoring a guest purchase opens once sign-in is connected."
            />
            <ConversionProof />
          </div>
        </section>
        {compare?.table ? (
          <section id={compare.id} className="ss-section">
            <div className="ss-container">
              <h2>{compare.title ?? t.priceCompareHeading}</h2>
              {compare.body ? <p className="ss-body"><InlineText text={compare.body} /></p> : null}
              <div className="ss-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col" aria-label="Feature" />
                      {(compare.table.columns ?? ["Free", "Pro"]).map((c) => (
                        <th key={c} scope="col">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(compare.table.rows ?? []).map((row, i) => (
                      <tr key={row.recordKey ?? i}>
                        <th scope="row">{row.cells[0]}</th>
                        <td>
                          <AllowanceCell label={row.cells[0]} tier="free" fallback={row.cells[1]} />
                        </td>
                        <td>
                          <AllowanceCell label={row.cells[0]} tier="pro" fallback={PRO_FACTS[row.cells[0]] ?? "Same as Free"} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : null}
        {sections
          .filter((s) => s.id !== "plans" && s.id !== "compare" && s.id !== "comparison")
          .map((section) => (
            <section key={section.id} id={section.id} className="ss-section">
              <div className="ss-container">
                {section.title ? <h2>{section.title}</h2> : null}
                {section.body ? <p className="ss-body"><InlineText text={section.body} /></p> : null}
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
                    <p><InlineText text={item.answer} /></p>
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

export default PricingPage;
