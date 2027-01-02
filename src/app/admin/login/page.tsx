"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Invalid credentials");
      }
      router.push("/admin/orders");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen vx-bg-admin text-vx-text flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <span className="font-display font-black text-3xl tracking-tight text-vx-heading">
            VYBEX
          </span>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-vx-muted mt-1">
            Admin &amp; Production Console
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-vx-surface border border-vx-divider p-8 space-y-5 shadow-editorial"
        >
          <h1 className="font-display text-lg font-bold text-center text-vx-heading">
            Sign In
          </h1>

          {error && (
            <div className="bg-red-500/10 border border-red-500/60 text-red-700 dark:text-red-300 text-xs px-4 py-3">
              {error}
            </div>
          )}

          <div>
            <label
              className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted mb-1.5"
              htmlFor="email"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2.5 text-sm placeholder:text-vx-muted/60 focus:outline-none focus:border-vx-accent"
              placeholder="admin@vybex.example"
            />
          </div>

          <div>
            <label
              className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted mb-1.5"
              htmlFor="password"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2.5 text-sm placeholder:text-vx-muted/60 focus:outline-none focus:border-vx-accent"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-vx-accent text-vx-accent-ink font-mono font-bold py-3 uppercase tracking-widest text-xs hover:opacity-95 disabled:opacity-50 transition-opacity"
          >
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>

        <p className="text-center text-vx-muted font-mono text-[11px] mt-6">
          VYBEX Internal Operations — Authorized Personnel Only
        </p>
      </div>
    </div>
  );
}
