"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Boxes,
  Calculator,
  Cpu,
  ExternalLink,
  Image as ImageIcon,
  LayoutTemplate,
  LogOut,
  MessageSquare,
  Package,
  Printer,
  Settings,
  Shirt,
  Users,
} from "lucide-react";
import type { AdminSessionPayload } from "@/lib/jwt";
import { AnimatedThemeToggler } from "@/components/ui/AnimatedThemeToggler";

const NAV_GROUPS = [
  {
    label: "Operations",
    items: [
      { href: "/admin/orders", label: "Orders", icon: Package },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes },
      { href: "/admin/quotes", label: "Bulk Quotes", icon: Calculator },
      { href: "/admin/production", label: "DTF Production", icon: Printer },
    ],
  },
  {
    label: "Clients & Insights",
    items: [
      { href: "/admin/customers", label: "Customers & Reviews", icon: Users },
      { href: "/admin/enquiries", label: "Enquiries", icon: MessageSquare },
      { href: "/admin/reports", label: "Business Intel", icon: BarChart3 },
    ],
  },
  {
    label: "Studio & System",
    items: [
      { href: "/admin/products", label: "Products & Sizing", icon: Shirt },
      { href: "/admin/designs", label: "Design Library", icon: ImageIcon },
      { href: "/admin/website-studio", label: "Website Studio", icon: LayoutTemplate },
      { href: "/admin/ai-agent", label: "AI Agent", icon: Cpu },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

export default function AdminChrome({
  session,
  children,
}: {
  session: AdminSessionPayload | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginRoute = pathname === "/admin/login";

  useEffect(() => {
    if (!session && !isLoginRoute) {
      router.replace("/admin/login");
    }
  }, [session, isLoginRoute, router]);

  if (isLoginRoute) {
    return <>{children}</>;
  }

  if (!session) {
    return (
      <div className="min-h-screen vx-bg-admin text-vx-text flex items-center justify-center font-mono text-xs uppercase tracking-widest">
        Verifying session…
      </div>
    );
  }

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    window.location.href = "/admin/login";
  }

  return (
    <div className="min-h-screen vx-bg-admin text-vx-text flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside
        aria-label="Admin sidebar"
        className="w-full md:w-64 bg-vx-surface border-b md:border-b-0 md:border-r border-vx-divider flex flex-col shrink-0"
      >
        <div className="p-6 border-b border-vx-divider flex items-start justify-between gap-2">
          <Link href="/admin/orders" className="block">
            <span className="font-display font-black text-2xl tracking-tight text-vx-heading">
              VYBEX
            </span>
            <span className="block font-mono text-[10px] text-vx-muted mt-0.5 uppercase tracking-[0.2em]">
              Admin &amp; DTF Production
            </span>
          </Link>
          <AnimatedThemeToggler />
        </div>

        <nav
          aria-label="Admin navigation"
          className="flex-1 py-3 flex md:flex-col overflow-x-auto md:overflow-y-auto md:space-y-4"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="flex md:flex-col">
              <div className="hidden md:block px-5 pb-1.5 font-mono text-[9.5px] uppercase tracking-[0.2em] text-vx-muted/80">
                {group.label}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-5 py-2.5 text-xs font-mono uppercase tracking-wider whitespace-nowrap transition-colors ${
                      active
                        ? "bg-vx-surface-elevated text-vx-heading border-b-2 md:border-b-0 md:border-l-2 border-vx-accent font-bold"
                        : "text-vx-muted hover:text-vx-text hover:bg-vx-surface-elevated/70"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-vx-divider space-y-2 hidden md:block">
          <div className="text-xs px-2">
            <p className="font-mono font-medium text-vx-text truncate">
              {session.email}
            </p>
            <p className="font-mono text-[10px] text-vx-heading uppercase tracking-wider mt-0.5">
              {session.role.replace(/_/g, " ")}
            </p>
          </div>
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-2 px-2 py-1.5 font-mono text-xs text-vx-muted hover:text-vx-text transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" /> View Storefront
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-2 py-1.5 font-mono text-xs text-vx-muted hover:text-red-600 dark:hover:text-red-400 transition-colors text-left"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <section aria-label="Admin workspace" className="flex-1 overflow-auto min-w-0">
        {children}
      </section>
    </div>
  );
}
