import { ArticlePage } from "@/components/site/ArticlePage";
import type { PageContent, SiteConfig } from "@/lib/content";

// Terms of Service: its copy carries the whole page.
export function TermsPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  return <ArticlePage content={content} config={config} path="/terms/" />;
}

export default TermsPage;
