import { ArticlePage } from "@/components/site/ArticlePage";
import type { PageContent, SiteConfig } from "@/lib/content";

// Refunds & Cancellation: its copy carries the whole page.
export function RefundsPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  return <ArticlePage content={content} config={config} path="/refunds/" />;
}

export default RefundsPage;
