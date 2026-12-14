"use client";

// The site's shared chrome: the header (brand, one short nav row, the
// account area at the far right, a menu on a phone) and the footer (the
// config's link groups and the smallprint). Look and words are the site's:
// nav labels come from lib/site-config.json's nav, chrome words from
// lib/ui-strings.ts, and every rule sits in globals.css / the recipe.

import { useState } from "react";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { EventsReporter } from "@/components/site/EventsReporter";
import { AccountArea } from "@/components/AccountArea";

const join = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(" ");

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const t = uiStringsFor(config.language ?? "en");
  const raw = currentPath ?? pathname ?? "/";
  const stripped = raw.replace(/^\/+|\/$/g, "");
  const normalized = stripped === "" ? "/" : `/${stripped}/`;
  const isCurrent = (href: string) =>
    href === normalized || (href !== "/" && normalized.startsWith(href));
  const brandName = config.title.split(" – ")[0];
  return (
    <header className="site-header">
      <div className="ss-container site-header-inner">
        <a className="site-brand" href="/" aria-label={config.title}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={config.brandLogo ?? "/brand/logo.svg"} alt="" width={28} height={28} />
          <span className="site-brand-name">{brandName}</span>
        </a>
        <EventsReporter analytics={config.runtimePrivacy?.analytics} />
        <nav className="site-nav" aria-label="Main">
          {config.nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={isCurrent(item.href) ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="site-header-end">
          <AccountArea />
          <button
            type="button"
            className="site-menu-btn"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? t.headerClose : t.headerMenu}
          </button>
        </div>
      </div>
      <div id="site-menu" className="site-menu" hidden={!open}>
        <div className="ss-container site-menu-inner">
          {config.nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={isCurrent(item.href) ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <AccountArea layout="list" />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const t = uiStringsFor(config.language ?? "en");
  return (
    <footer className="site-footer">
      <div className="ss-container site-footer-inner">
        <div className="site-footer-brand">
          <span className="site-brand-name">{config.title.split(" – ")[0]}</span>
          {config.footerNote ? <p className="site-footer-note">{config.footerNote}</p> : null}
        </div>
        {(config.footerGroups ?? []).map((group) => (
          <div key={group.title} className="site-footer-group">
            <h2>{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="ss-container site-footer-smallprint">
        <span>© {new Date().getFullYear()} {config.title.split(" – ")[0]}</span>
        <span className="site-footer-updated">{t.lastUpdated} <time dateTime="2026-11-28">28 November 2026</time></span>
        <a href="https://shipsite.ai" rel="noopener">{t.footerAttribution}</a>
        <a href="#top">{t.footerTop}</a>
      </div>
    </footer>
  );
}
