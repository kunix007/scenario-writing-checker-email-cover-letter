import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import AboutPage from "./AboutPage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import AtsCheckerPage from "./AtsCheckerPage";
import AtsCheckForCoverLetterPage from "./AtsCheckForCoverLetterPage";
import CoverLetterExamplesPage from "./CoverLetterExamplesPage";
import CoverLetterTemplatesPage from "./CoverLetterTemplatesPage";
import CoverLetterFormatPage from "./CoverLetterFormatPage";
import CoverLetterChecklistPage from "./CoverLetterChecklistPage";
import CoverLetterVsJobMatchPage from "./CoverLetterVsJobMatchPage";
import GoodCoverLetterExamplesPage from "./GoodCoverLetterExamplesPage";
import CoverLetterVsResumePage from "./CoverLetterVsResumePage";
import EmailCheckerPage from "./EmailCheckerPage";
import GrammarlyCoverLetterCheckerPage from "./GrammarlyCoverLetterCheckerPage";
import CareerChangeCoverLetterPage from "./CareerChangeCoverLetterPage";
import NursingCoverLetterExamplesPage from "./NursingCoverLetterExamplesPage";
import HowToAddressCoverLetterPage from "./HowToAddressCoverLetterPage";
import HowLongShouldCoverLetterBePage from "./HowLongShouldCoverLetterBePage";
import HowToStartCoverLetterPage from "./HowToStartCoverLetterPage";
import HowToEndCoverLetterPage from "./HowToEndCoverLetterPage";
import HowToWriteCoverLetterPage from "./HowToWriteCoverLetterPage";
import MethodologyPage from "./MethodologyPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundPage from "./RefundPage";
import RefundsPage from "./RefundsPage";
import StudentCoverLetterSamplePage from "./StudentCoverLetterSamplePage";
import TermsPage from "./TermsPage";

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
  "/ats-check-for-cover-letter/": AtsCheckForCoverLetterPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/cover-letter-checker-ats/": AtsCheckerPage,
  "/cover-letter-checklist/": CoverLetterChecklistPage,
  "/cover-letter-examples/": CoverLetterExamplesPage,
  "/cover-letter-format/": CoverLetterFormatPage,
  "/cover-letter-templates/": CoverLetterTemplatesPage,
  "/cover-letter-vs-job-description-match/": CoverLetterVsJobMatchPage,
  "/cover-letter-vs-resume/": CoverLetterVsResumePage,
  "/career-change-cover-letter/": CareerChangeCoverLetterPage,
  "/nursing-cover-letter-examples/": NursingCoverLetterExamplesPage,
  "/good-cover-letter-examples/": GoodCoverLetterExamplesPage,
  "/email-checker/": EmailCheckerPage,
  "/grammarly-cover-letter-checker/": GrammarlyCoverLetterCheckerPage,
  "/how-to-address-a-cover-letter/": HowToAddressCoverLetterPage,
  "/how-long-should-a-cover-letter-be/": HowLongShouldCoverLetterBePage,
  "/how-to-end-a-cover-letter/": HowToEndCoverLetterPage,
  "/how-to-start-a-cover-letter/": HowToStartCoverLetterPage,
  "/how-to-write-a-cover-letter/": HowToWriteCoverLetterPage,
  "/methodology/": MethodologyPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/refunds/": RefundsPage,
  "/student-cover-letter-sample/": StudentCoverLetterSamplePage,
  "/terms/": TermsPage,
};

