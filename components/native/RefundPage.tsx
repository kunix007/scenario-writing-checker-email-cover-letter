import { ArticlePage } from "@/components/site/ArticlePage";
import type { PageContent, SiteConfig } from "@/lib/content";

// Refund Policy: its copy carries the whole page.
export function RefundPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  return <ArticlePage content={content} config={config} path="/refund/" />;
}

export default RefundPage;
