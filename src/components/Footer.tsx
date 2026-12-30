import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/db";

export async function Footer() {
  const business = await prisma.businessSetting
    .findUnique({ where: { id: "default" } })
    .catch(() => null);

  return (
    <footer className="bg-obsidian text-pearl border-t border-border-dark">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <div className="font-display text-2xl font-bold tracking-tighter flex items-center gap-2">
              <span>{business?.brandName || "VYBEX"}</span>
              <span className="inline-block w-2 h-2 bg-acid-lime" />
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Futuristic 3D streetwear studio &amp; roll-based DTF T-shirt printing.
              Every design is inspected before film printing.
            </p>
            <div className="text-xs font-mono text-zinc-500 space-y-1">
              <p>{business?.legalEntityName || "VYBEX Apparel (Configurable in Admin)"}</p>
              <p>{business?.supportEmail || "support@vybex.placeholder"}</p>
            </div>
          </div>

          <nav aria-label="Shop and 3D Studio">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-chrome mb-4">
              Shop &amp; 3D Studio
            </h2>
            <ul className="space-y-2.5 text-sm text-zinc-300">
              <li><Link href="/shop" className="hover:text-acid-lime transition-colors">Shop All</Link></li>
              <li><Link href="/products" className="hover:text-acid-lime transition-colors">Product Catalog</Link></li>
              <li><Link href="/customizer" className="hover:text-acid-lime transition-colors">3D T-Shirt Customizer</Link></li>
              <li><Link href="/bulk-orders" className="hover:text-acid-lime transition-colors">Bulk &amp; Team Orders</Link></li>
              <li><Link href="/cart" className="hover:text-acid-lime transition-colors">Shopping Cart</Link></li>
            </ul>
          </nav>

          <nav aria-label="Studio Info">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-chrome mb-4">
              Studio Info
            </h2>
            <ul className="space-y-2.5 text-sm text-zinc-300">
              <li><Link href="/account" className="hover:text-acid-lime transition-colors">My Account</Link></li>
              <li><Link href="/support" className="hover:text-acid-lime transition-colors">Support Centre</Link></li>
              <li><Link href="/size-guide" className="hover:text-acid-lime transition-colors">Size Guide (Regular &amp; Oversized)</Link></li>
              <li><Link href="/track-order" className="hover:text-acid-lime transition-colors">Track Order</Link></li>
              <li><Link href="/faq" className="hover:text-acid-lime transition-colors">FAQ</Link></li>
              <li><Link href="/about" className="hover:text-acid-lime transition-colors">About VYBEX</Link></li>
              <li><Link href="/contact" className="hover:text-acid-lime transition-colors">Contact Us</Link></li>
            </ul>
          </nav>

          <nav aria-label="Policies and Operations">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-chrome mb-4">
              Policies &amp; Operations
            </h2>
            <ul className="space-y-2.5 text-sm text-zinc-300">
              <li><Link href="/privacy-policy" className="hover:text-acid-lime transition-colors">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-acid-lime transition-colors">Terms &amp; Conditions</Link></li>
              <li><Link href="/refund-policy" className="hover:text-acid-lime transition-colors">Refund &amp; Replacement Policy</Link></li>
              <li><Link href="/shipping-policy" className="hover:text-acid-lime transition-colors">Shipping Policy</Link></li>
              <li><Link href="/admin" className="text-zinc-500 hover:text-pearl transition-colors">Admin Console</Link></li>
            </ul>
          </nav>
        </div>

        <div className="mt-12 pt-6 border-t border-border-dark flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500 font-mono">
          <p>© {new Date().getFullYear()} {business?.brandName || "VYBEX"}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
