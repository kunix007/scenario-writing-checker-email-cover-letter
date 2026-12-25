import { ArticlePage } from "@/components/site/ArticlePage";
import type { PageContent, SiteConfig } from "@/lib/content";

// Cookie Policy: its copy carries the whole page.
export function CookiesPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  return <ArticlePage content={content} config={config} path="/cookies/" />;
}

export default CookiesPage;
