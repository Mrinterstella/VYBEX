import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { isSafeStudioUrl } from "@/lib/website-studio";
import { getPublishedWebsiteConfig } from "@/lib/website-studio-store";

export async function Footer() {
  const [business, publishedStudio] = await Promise.all([
    prisma.businessSetting.findUnique({ where: { id: "default" } }).catch(() => null),
    getPublishedWebsiteConfig().catch(() => null),
  ]);

  const footerCfg = publishedStudio?.config.chrome.footer;
  const brandName =
    publishedStudio?.config.chrome.logoText || business?.brandName || "VYBEX";

  return (
    <footer className="bg-vx-surface text-vx-text border-t border-vx-divider">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <div className="font-display text-2xl font-bold tracking-tight flex items-center gap-2.5 text-vx-heading">
              <span>{brandName}</span>
              <span
                className="inline-block w-2 h-2"
                style={{ backgroundColor: "var(--vx-accent-secondary, var(--vx-accent))" }}
                aria-hidden="true"
              />
            </div>
            <p className="text-sm text-vx-muted leading-relaxed">
              {footerCfg?.tagline ||
                "Futuristic 3D streetwear studio & roll-based DTF T-shirt printing. Every design is inspected before film printing."}
            </p>
            <div className="text-xs font-mono text-vx-muted space-y-1">
              <p>{business?.legalEntityName || "VYBEX Apparel (Configurable in Admin)"}</p>
              <p>{business?.supportEmail || "support@vybex.placeholder"}</p>
            </div>
          </div>

          {footerCfg?.columns && footerCfg.columns.length > 0 ? (
            footerCfg.columns.map((col) => (
              <nav key={col.id} aria-label={col.heading}>
                <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-vx-heading mb-4">
                  {col.heading}
                </h2>
                <ul className="space-y-2.5 text-sm text-vx-muted">
                  {col.links.map((link) => {
                    if (!isSafeStudioUrl(link.href)) return null;
                    const isExternal = link.href.startsWith("https://");
                    return (
                      <li key={link.id}>
                        {isExternal ? (
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-vx-heading transition-colors"
                          >
                            {link.label}
                          </a>
                        ) : (
                          <Link
                            href={link.href}
                            className={
                              link.href === "/admin"
                                ? "text-vx-muted/80 hover:text-vx-heading transition-colors"
                                : "hover:text-vx-heading transition-colors"
                            }
                          >
                            {link.label}
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </nav>
            ))
          ) : (
            <>
              <nav aria-label="Shop and 3D Studio">
                <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-vx-heading mb-4">
                  Shop &amp; 3D Studio
                </h2>
                <ul className="space-y-2.5 text-sm text-vx-muted">
                  <li><Link href="/shop" className="hover:text-vx-heading transition-colors">Shop All</Link></li>
                  <li><Link href="/products" className="hover:text-vx-heading transition-colors">Product Catalog</Link></li>
                  <li><Link href="/customizer" className="hover:text-vx-heading transition-colors">3D T-Shirt Customizer</Link></li>
                  <li><Link href="/bulk-orders" className="hover:text-vx-heading transition-colors">Bulk &amp; Team Orders</Link></li>
                  <li><Link href="/cart" className="hover:text-vx-heading transition-colors">Shopping Cart</Link></li>
                </ul>
              </nav>
              <nav aria-label="Studio Info">
                <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-vx-heading mb-4">
                  Studio Info
                </h2>
                <ul className="space-y-2.5 text-sm text-vx-muted">
                  <li><Link href="/account" className="hover:text-vx-heading transition-colors">My Account</Link></li>
                  <li><Link href="/support" className="hover:text-vx-heading transition-colors">Support Centre</Link></li>
                  <li><Link href="/size-guide" className="hover:text-vx-heading transition-colors">Size Guide (Regular &amp; Oversized)</Link></li>
                  <li><Link href="/track-order" className="hover:text-vx-heading transition-colors">Track Order</Link></li>
                  <li><Link href="/faq" className="hover:text-vx-heading transition-colors">FAQ</Link></li>
                  <li><Link href="/about" className="hover:text-vx-heading transition-colors">About VYBEX</Link></li>
                  <li><Link href="/contact" className="hover:text-vx-heading transition-colors">Contact Us</Link></li>
                </ul>
              </nav>
              <nav aria-label="Policies and Operations">
                <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-vx-heading mb-4">
                  Policies &amp; Operations
                </h2>
                <ul className="space-y-2.5 text-sm text-vx-muted">
                  <li><Link href="/privacy-policy" className="hover:text-vx-heading transition-colors">Privacy Policy</Link></li>
                  <li><Link href="/terms" className="hover:text-vx-heading transition-colors">Terms &amp; Conditions</Link></li>
                  <li><Link href="/refund-policy" className="hover:text-vx-heading transition-colors">Refund &amp; Replacement Policy</Link></li>
                  <li><Link href="/shipping-policy" className="hover:text-vx-heading transition-colors">Shipping Policy</Link></li>
                  <li><Link href="/admin" className="text-vx-muted/80 hover:text-vx-heading transition-colors">Admin Console</Link></li>
                </ul>
              </nav>
            </>
          )}
        </div>

        <div className="mt-12 pt-6 border-t border-vx-divider flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-vx-muted font-mono">
          <p>
            © {new Date().getFullYear()} {brandName}.{" "}
            {footerCfg?.copyrightNote || "All rights reserved."}
          </p>
          {footerCfg?.socialLinks && footerCfg.socialLinks.length > 0 ? (
            <div className="flex flex-wrap items-center gap-4">
              {footerCfg.socialLinks.map((social) => {
                if (!social.href || !isSafeStudioUrl(social.href)) return null;
                return (
                  <a
                    key={social.id}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="uppercase tracking-wider hover:text-vx-heading transition-colors"
                  >
                    {social.label}
                  </a>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
