import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import ContactPage from "./ContactPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundsPage from "./RefundsPage";
import TermsPage from "./TermsPage";
import AboutPage from "./AboutPage";
import EmailCheckerPage from "./EmailCheckerPage";
import MethodologyPage from "./MethodologyPage";
import CoverLetterExamplesPage from "./CoverLetterExamplesPage";
import CoverLetterChecklistPage from "./CoverLetterChecklistPage";
import HowToWriteCoverLetterPage from "./HowToWriteCoverLetterPage";
import HowLongShouldCoverLetterBePage from "./HowLongShouldCoverLetterBePage";
import AtsCheckerPage from "./AtsCheckerPage";
import CoverLetterVsJobMatchPage from "./CoverLetterVsJobMatchPage";
import CoverLetterTemplatesPage from "./CoverLetterTemplatesPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/about/": AboutPage,
  "/contact/": ContactPage,
  "/email-checker/": EmailCheckerPage,
  "/methodology/": MethodologyPage,
  "/cover-letter-examples/": CoverLetterExamplesPage,
  "/cover-letter-checklist/": CoverLetterChecklistPage,
  "/how-to-write-a-cover-letter/": HowToWriteCoverLetterPage,
  "/how-long-should-a-cover-letter-be/": HowLongShouldCoverLetterBePage,
  "/cover-letter-checker-ats/": AtsCheckerPage,
  "/cover-letter-vs-job-description-match/": CoverLetterVsJobMatchPage,
  "/cover-letter-templates/": CoverLetterTemplatesPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refunds/": RefundsPage,
  "/terms/": TermsPage,
};

