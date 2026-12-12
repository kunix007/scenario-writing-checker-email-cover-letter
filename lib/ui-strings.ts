// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  headerMenu: "Menu",
  headerClose: "Close menu",

  toolLetterLabel: "Your cover letter or application email",
  toolLetterPlaceholder: "Dear Hiring Manager, …",
  toolJobLabel: "The job description you're applying to",
  toolJobPlaceholder: "Paste the full job posting here…",
  checkReady: "Check my cover letter",
  checkNotReady: "Paste your cover letter to check it",
  checkWorking: "Checking your letter…",
  progressReading: "Reading your letter",
  progressComparing: "Comparing it with the job description",
  progressScoring: "Scoring each dimension",

  errorEmptyLetter: "Paste your cover letter first — the checker needs the draft you want reviewed.",
  errorEmptyJob: "Paste the job description — the checker needs it to match your letter.",
  errorTooLong: "The letter and job description together are limited to {limit} characters. Trim them and check again.",
  errorQuota: "You've used the free checks on this plan. The full AI check needs Pro.",
  errorNotConnected: "The full AI check isn't connected yet. Your instant pre-check above still ran, entirely in your browser.",
  errorNetwork: "The check couldn't be completed just now. Try again in a moment.",

  precheckTitle: "Instant pre-check",
  precheckNote: "Ran in your browser. Nothing was sent anywhere.",
  precheckNoteSent: "Pre-check ran in your browser; the letter and job description went to this site's server for the full AI check.",
  findingsTitle: "Fix these lines",
  matchedTitle: "Job description keywords your letter already uses",
  missingTitle: "Job description keywords your letter doesn't use",
  fullTitle: "Full check result",
  scoreLabel: "Score",
  summaryTitle: "In short",
  dimensionHeader: "What the check looked at",
  beforeAfter: "Re-check: {before} → {after}, {delta}",
  scoreBefore: "Before",
  scoreAfter: "After",
  exportReportLink: "Download this report as a text file",

  limitTitle: "You've used your free full checks",
  limitUnit: "full checks",
  limitWorkaround: "You can keep running the instant pre-check in your browser as often as you like.",
  limitFreeLabel: "Free plan",
  limitPaidLabel: "Pro",

  offerResultTitle: "Want the full AI review on this letter?",
  offerBulletFullReview: "Every check runs the full AI review against your target job",
  offerBulletChecks: "120 full checks a month",
  offerBulletRecheck: "Re-check the same letter and watch your score move",
  trustLead: "Cancel anytime · ",
  trustRefundLead: "refunds follow our ",
  trustRefundPolicy: "refunds policy",

  waitTitle: "The free check is instant — Pro's full review is worth the short wait",
  waitFreeLabel: "Free pre-check",
  waitPaidLabel: "Pro full review",

  contactEmailLabel: "Your email, for the reply",
  contactMessageLabel: "Your message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactStored: "Thanks — your message was stored. We'll reply to {email}.",
  contactError: "The message could not be stored just now. Please try again.",

  footerTop: "Back to top",
  footerAttribution: "Made with ShipSite.ai",
  lastUpdated: "Last updated",

  proComingSoon: "Pro sign-up opens soon — purchases aren't live on the site yet.",
  ctaComingSoon: "Pro opens soon",
  priceCompareHeading: "Free and Pro, side by side",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
