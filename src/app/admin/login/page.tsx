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
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        signal: controller.signal,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Invalid credentials");
      }
      router.push("/admin/orders");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof DOMException && err.name === "AbortError"
          ? "Login request failed or timed out."
          : err instanceof Error
            ? err.message
            : "Login failed"
      );
    } finally {
      window.clearTimeout(timeout);
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-vybex-charcoal text-vybex-wood-cream flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <span className="font-display font-black text-3xl tracking-tight text-acid-lime">
            VYBEX
          </span>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-zinc-400 mt-1">
            Admin &amp; Production Console
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-charcoal border border-border-dark p-8 space-y-5"
        >
          <h1 className="font-display text-lg font-bold text-center">Sign In</h1>

          {error && (
            <div className="bg-red-950/70 border border-red-700 text-red-200 text-xs px-4 py-3">
              {error}
            </div>
          )}

          <div>
            <label
              className="block font-mono text-[11px] uppercase tracking-wider text-zinc-400 mb-1.5"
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
              className="w-full bg-obsidian border border-border-dark text-off-white px-3 py-2.5 text-sm placeholder:text-zinc-600 focus:outline-none focus:border-acid-lime"
              placeholder="admin@vybex.example"
            />
          </div>

          <div>
            <label
              className="block font-mono text-[11px] uppercase tracking-wider text-zinc-400 mb-1.5"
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
              className="w-full bg-obsidian border border-border-dark text-off-white px-3 py-2.5 text-sm placeholder:text-zinc-600 focus:outline-none focus:border-acid-lime"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-acid-lime text-obsidian font-mono font-bold py-3 uppercase tracking-widest text-xs hover:bg-acid-lime-dark disabled:opacity-50 transition-colors"
          >
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>

        <p className="text-center text-zinc-500 font-mono text-[11px] mt-6">
          VYBEX Internal Operations — Authorized Personnel Only
        </p>
      </div>
    </div>
  );
}
