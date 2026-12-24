"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ExternalLink,
  Image as ImageIcon,
  LogOut,
  MessageSquare,
  Package,
  Printer,
  Settings,
  Shirt,
} from "lucide-react";
import type { AdminSessionPayload } from "@/lib/jwt";

const NAV_ITEMS = [
  { href: "/admin/orders", label: "Orders", icon: Package },
  { href: "/admin/enquiries", label: "Enquiries", icon: MessageSquare },
  { href: "/admin/products", label: "Products & Sizing", icon: Shirt },
  { href: "/admin/designs", label: "Design Library", icon: ImageIcon },
  { href: "/admin/production", label: "DTF Production", icon: Printer },
  { href: "/admin/reports", label: "Reports", icon: BarChart3 },
  { href: "/admin/settings", label: "Settings", icon: Settings },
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
      <div className="min-h-screen vx-bg-admin text-off-white flex items-center justify-center font-mono text-xs uppercase tracking-widest">
        Verifying session…
      </div>
    );
  }

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    window.location.href = "/admin/login";
  }

  return (
    <div className="min-h-screen vx-bg-admin text-off-white flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside aria-label="Admin sidebar" className="w-full md:w-64 bg-[#090A0D] border-b md:border-b-0 md:border-r border-[#242934] flex flex-col shrink-0">
        <div className="p-6 border-b border-border-dark">
          <Link href="/admin/orders" className="block">
            <span className="font-display font-black text-2xl tracking-tight text-acid-lime">
              VYBEX
            </span>
            <span className="block font-mono text-[10px] text-zinc-400 mt-0.5 uppercase tracking-[0.2em]">
              Admin &amp; DTF Production
            </span>
          </Link>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 py-3 flex md:flex-col overflow-x-auto md:overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-5 py-3 text-xs font-mono uppercase tracking-wider whitespace-nowrap transition-colors ${
                  active
                    ? "bg-graphite text-acid-lime border-b-2 md:border-b-0 md:border-l-2 border-acid-lime font-bold"
                    : "text-zinc-400 hover:text-off-white hover:bg-charcoal"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border-dark space-y-2 hidden md:block">
          <div className="text-xs px-2">
            <p className="font-mono font-medium text-off-white truncate">
              {session.email}
            </p>
            <p className="font-mono text-[10px] text-acid-lime uppercase tracking-wider mt-0.5">
              {session.role.replace(/_/g, " ")}
            </p>
          </div>
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-2 px-2 py-1.5 font-mono text-xs text-zinc-400 hover:text-off-white transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" /> View Storefront
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-2 py-1.5 font-mono text-xs text-zinc-400 hover:text-red-400 transition-colors text-left"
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
