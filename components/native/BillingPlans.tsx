"use client";

// The pricing page's plan cards and billing toggle. Both billing sets are
// always in the page's HTML; the toggle only switches which set shows
// (hidden attribute), so the static page and the hydrated page agree.

import { useState } from "react";
import { type UiStrings } from "@/lib/ui-strings";
import { PlanCheckoutCta } from "@/components/native/PayGate";

export type PlanCard = {
  id: string;
  name: string;
  amount: string;
  per?: string;
  strike?: string;
  note?: string;
  body: string;
  cta: string;
  href: string;
  product?: string;
  offer?: string;
  terms?: string;
  featured?: boolean;
  plainLink?: boolean;
};

function TierCard({ card, t, hidden }: { card: PlanCard; t: UiStrings; hidden?: boolean }) {
  return (
    <article
      className={card.featured ? "price-tier price-tier-featured" : "price-tier"}
      hidden={hidden}
      data-plan={card.product ?? "free"}
    >
      {card.featured ? <p className="price-badge">{t.badgeIntro}</p> : null}
      <h3>{card.name}</h3>
      <p className="price-line">
        <span className="price-amount">{card.amount}</span>
        {card.per ? <span className="price-per">{card.per}</span> : null}
        {card.strike ? <s className="price-strike">{card.strike}</s> : null}
      </p>
      {card.note ? <p className="price-note">{card.note}</p> : null}
      <p className="tier-body">{card.body}</p>
      {card.plainLink ? (
        <p className="price-cta">
          <a className="btn btn-outline" href={card.href}>
            {card.cta}
          </a>
        </p>
      ) : (
        <>
          <PlanCheckoutCta
            cta={{ label: card.cta, href: card.href, product: card.product }}
            note={t.paidUnavailable}
            moment="page"
            offer={card.offer}
          />
          {card.terms ? <p className="price-terms">{card.terms}</p> : null}
        </>
      )}
    </article>
  );
}

export default function BillingPlans({
  free,
  month,
  year,
  t,
}: {
  free: PlanCard;
  month: PlanCard[];
  year: PlanCard[];
  t: UiStrings;
}) {
  const [billing, setBilling] = useState<"month" | "year">("month");
  return (
    <div className="price-plans">
      <div className="price-billing" role="group" aria-label={t.billingLabel}>
        <button
          type="button"
          className={billing === "month" ? "price-billing-btn is-active" : "price-billing-btn"}
          aria-pressed={billing === "month"}
          onClick={() => setBilling("month")}
        >
          {t.billingMonthly}
        </button>
        <button
          type="button"
          className={billing === "year" ? "price-billing-btn is-active" : "price-billing-btn"}
          aria-pressed={billing === "year"}
          onClick={() => setBilling("year")}
        >
          {t.billingYearly}
        </button>
      </div>
      <div className="price-tiers" data-billing={billing}>
        <TierCard card={free} t={t} />
        <div className="price-slot">
          {month.map((card) => (
            <TierCard key={card.id} card={card} t={t} hidden={billing !== "month"} />
          ))}
          {year.map((card) => (
            <TierCard key={card.id} card={card} t={t} hidden={billing !== "year"} />
          ))}
        </div>
        <div className="price-slot">
          {month.slice(1).map((card) => (
            <TierCard key={card.id} card={card} t={t} hidden={billing !== "month"} />
          ))}
          {year.slice(1).map((card) => (
            <TierCard key={card.id} card={card} t={t} hidden={billing !== "year"} />
          ))}
        </div>
      </div>
    </div>
  );
}
