import { ArticlePage } from "@/components/site/ArticlePage";
import type { PageContent, SiteConfig } from "@/lib/content";

// Privacy Policy: its copy carries the whole page.
export function PrivacyPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  return <ArticlePage content={content} config={config} path="/privacy/" />;
}

export default PrivacyPage;
